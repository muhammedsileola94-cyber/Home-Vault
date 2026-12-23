"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin, requireProfile } from "@/lib/auth";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { isUuid } from "@/lib/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { parseAmount, parseFood, parseQuantity } from "@/lib/validation";

const fail = (message: string): ActionResult => ({ ok: false, message });
const done = (message: string): ActionResult => ({ ok: true, message });
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const PRICE_HELP = "Enter the price in numbers, like 500. It must be more than zero.";
const TRY_AGAIN = "Something went wrong and nothing was changed. Please try again.";

/** Messages raised by our own database functions are written for people. */
function dbMessage(error: { code?: string; message: string }) {
  console.error("[homevault]", error.code, error.message);
  if (error.code === "P0001" || (error.code === "42501" && error.message.startsWith("Only an"))) return error.message;
  return TRY_AGAIN;
}

// ------------------------------------------------------------------ Sign in

export async function signIn(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: text(form, "email"),
    password: String(form.get("password") ?? ""),
  });
  if (error) {
    if (error.code === "invalid_credentials") return fail("That email or password is not correct.");
    if (error.status === 429) return fail("Too many attempts. Wait a few minutes and try again.");
    if (error.code === "email_not_confirmed") return fail("This login has not been confirmed yet. Ask your administrator.");
    console.error("[homevault] sign in", error.message);
    return fail("We could not sign you in. Check your connection and try again.");
  }
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function requestPasswordReset(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const origin = (await headers()).get("origin");
  const { error } = await supabase.auth.resetPasswordForEmail(text(form, "email"), {
    redirectTo: `${origin}/auth/callback`,
  });
  if (error) {
    console.error("[homevault] reset", error.message);
    if (error.status === 429) return fail("Too many requests. Wait a while before asking again.");
    return fail("We could not send the email. Please try again, or ask your administrator.");
  }
  return done("If that email has a login, a reset link is on its way. Open it on this same device.");
}

const RECOVERY_COOKIE = "hv_recovery";

/** Final step of "forgot password": only works right after opening the emailed link. */
export async function resetPassword(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const store = await cookies();
  if (!store.get(RECOVERY_COOKIE)) return fail("This reset link has expired. Ask for a new one.");
  const result = await savePassword(form);
  if (!result.ok) return result;
  store.delete(RECOVERY_COOKIE);
  redirect("/");
}

export async function changePassword(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const profile = await requireProfile();
  const check = createPlainClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await check.auth.signInWithPassword({
    email: profile.email,
    password: String(form.get("current") ?? ""),
  });
  if (error) return fail("Your current password is not correct.");
  await check.auth.signOut({ scope: "local" });
  return savePassword(form);
}

async function savePassword(form: FormData): Promise<ActionResult> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return fail("Use at least 8 characters for the new password.");
  if (password !== form.get("confirm")) return fail("The two new passwords do not match.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return fail("Choose a password you have not used before.");
    if (error.code === "weak_password") return fail("That password is too easy to guess. Try a longer one.");
    console.error("[homevault] password", error.message);
    return fail(TRY_AGAIN);
  }
  return done("Your password has been changed.");
}

// ---------------------------------------------------------------- Recording

/**
 * `id` is made once by the form. If a slow connection sends the same form
 * twice, the database refuses the second copy and we report success.
 */
async function insertOnce(id: string, row: Record<string, unknown>, message: string): Promise<ActionResult> {
  if (!isUuid(id)) return fail(TRY_AGAIN);
  await requireProfile();
  const supabase = await createClient();
  const { error } = await supabase.from("transactions").insert({ id, ...row });
  if (error) {
    if (error.code !== "23505") return fail(dbMessage(error));
    const { data } = await supabase.from("transactions").select("id").eq("id", id).maybeSingle();
    if (!data) return fail(TRY_AGAIN);
  }
  revalidatePath("/", "layout");
  return done(message);
}

export async function recordCash(input: { id: string; amount: string; description: string }) {
  const amount = parseAmount(input.amount);
  if (amount.error !== undefined) return fail(amount.error);
  const description = String(input.description ?? "").trim();
  if (description.length > 300) return fail("The purpose is too long (300 characters at most).");
  return insertOnce(
    input.id,
    { transaction_type: "cash", amount: amount.value, description: description || null },
    "Cash record saved.",
  );
}

export async function recordFood(input: {
  id: string; item: string; quantity: string; unit: string; otherUnit: string; price: string; description: string;
}) {
  const food = parseFood(input);
  if (!food.value) return fail(food.error);
  const qty = parseQuantity(input.quantity);
  if (qty.error !== undefined) return fail(qty.error);
  const price = parseAmount(input.price);
  if (price.error !== undefined) return fail(PRICE_HELP);
  const description = String(input.description ?? "").trim();
  if (description.length > 300) return fail("The description is too long (300 characters at most).");
  return insertOnce(
    input.id,
    {
      transaction_type: "food", item_name: food.value.item, quantity: qty.value,
      unit: food.value.unit, price: price.value, description: description || null,
    },
    "Food record saved.",
  );
}

export async function addPurchaseItem(input: {
  id: string; transactionId: string; item: string; price: string; quantity: string;
}): Promise<ActionResult> {
  const item_name = String(input.item ?? "").trim().replace(/\s+/g, " ");
  const quantity = String(input.quantity ?? "").trim();
  if (!item_name || item_name.length > 100) return fail("Enter the item you bought.");
  if (quantity.length > 40) return fail("\"How much\" is too long (40 characters at most).");
  const price = parseAmount(input.price);
  if (price.error !== undefined) return fail("Enter the price you paid in numbers, like 500.");
  if (!isUuid(input.id) || !isUuid(input.transactionId)) return fail(TRY_AGAIN);
  await requireProfile();
  const supabase = await createClient();
  const { error } = await supabase.from("purchase_items").insert({
    id: input.id, transaction_id: input.transactionId, item_name, quantity: quantity || null, price: price.value,
  });
  if (error) {
    if (error.code !== "23505") return fail(dbMessage(error));
    const { data } = await supabase.from("purchase_items").select("id").eq("id", input.id).maybeSingle();
    if (!data) return fail(TRY_AGAIN);
  }
  revalidatePath("/", "layout");
  return done(`${item_name} added.`);
}

export async function removePurchaseItem(id: string): Promise<ActionResult> {
  await requireProfile();
  if (!isUuid(id)) return fail(TRY_AGAIN);
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_purchase_item", { p_id: id });
  if (error) return fail(dbMessage(error));
  revalidatePath("/", "layout");
  return done("Item removed.");
}

// ------------------------------------------------------------ Administration

export async function correctTransaction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const reason = text(form, "reason");
  if (!reason) return fail("Give a short reason for the correction.");
  const args: Record<string, unknown> = {
    p_id: text(form, "id"), p_reason: reason.slice(0, 300), p_description: text(form, "description").slice(0, 300),
  };
  if (form.get("type") === "cash") {
    const amount = parseAmount(form.get("amount"));
    if (amount.error !== undefined) return fail(amount.error);
    args.p_amount = amount.value;
  } else {
    const food = parseFood({ item: form.get("item"), unit: form.get("unit"), otherUnit: form.get("otherUnit") });
    if (!food.value) return fail(food.error);
    const qty = parseQuantity(form.get("quantity"));
    if (qty.error !== undefined) return fail(qty.error);
    if (text(form, "price")) {
      const price = parseAmount(form.get("price"));
      if (price.error !== undefined) return fail(PRICE_HELP);
      args.p_price = price.value;
    }
    Object.assign(args, { p_item_name: food.value.item, p_quantity: qty.value, p_unit: food.value.unit });
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("correct_transaction", args);
  if (error) return fail(dbMessage(error));
  revalidatePath("/", "layout");
  return done("Correction saved. The original is kept in the change history.");
}

export async function setTransactionStatus(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const status = form.get("status") === "active" ? "active" : "voided";
  const reason = text(form, "reason");
  if (!reason) return fail(`Give a short reason for ${status === "voided" ? "voiding" : "restoring"} this record.`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_transaction_status", {
    p_id: text(form, "id"), p_status: status, p_reason: reason.slice(0, 300),
  });
  if (error) return fail(dbMessage(error));
  revalidatePath("/", "layout");
  return done(status === "voided" ? "Record voided. It no longer counts in the totals." : "Record restored.");
}

export async function payOutstanding(input: { id: string; expected: number; note: string }): Promise<ActionResult> {
  await requireAdmin();
  const note = String(input.note ?? "").trim();
  if (!isUuid(input.id) || !Number.isFinite(input.expected)) return fail(TRY_AGAIN);
  if (note.length > 200) return fail("The note is too long (200 characters at most).");
  const supabase = await createClient();
  const { error } = await supabase.rpc("pay_outstanding", { p_id: input.id, p_expected: input.expected, p_note: note || null });
  // Also after a refusal, so the page shows the balance as it is now.
  revalidatePath("/", "layout");
  if (error) return fail(dbMessage(error));
  return done("Payment confirmed. The balance is cleared.");
}

export async function undoPayment(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = text(form, "id");
  const reason = text(form, "reason");
  if (!isUuid(id)) return fail(TRY_AGAIN);
  if (!reason) return fail("Give a short reason for undoing the payment.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("undo_payment", { p_id: id, p_reason: reason.slice(0, 300) });
  if (error) return fail(dbMessage(error));
  revalidatePath("/", "layout");
  return done("Payment undone. Its records are outstanding again.");
}

const NO_KEY = "SUPABASE_SECRET_KEY is not set on the server, so logins cannot be managed. See the setup guide.";

export async function createMember(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const full_name = text(form, "full_name").replace(/\s+/g, " ");
  const email = text(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const role = form.get("role") === "admin" ? "admin" : "member";
  if (!full_name || full_name.length > 80) return fail("Enter the person's name.");
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email address.");
  if (password.length < 8) return fail("The password needs at least 8 characters.");

  const admin = createAdminClient();
  if (!admin) return fail(NO_KEY);
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists") return fail("There is already a login with that email.");
    if (error?.code === "weak_password") return fail("That password is too easy to guess. Try a longer one.");
    console.error("[homevault] create member", error?.message);
    return fail(TRY_AGAIN);
  }
  const { error: profileError } = await admin
    .from("profiles")
    .upsert({ id: data.user.id, full_name, email, role, is_active: true });
  revalidatePath("/family");
  if (profileError) {
    console.error("[homevault] activate member", profileError.message);
    return fail("The login was created but is not active yet. Find them in the list and switch the account on.");
  }
  return done(`${full_name} can now sign in.`);
}

export async function updateMember(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireAdmin();
  const id = text(form, "id");
  const full_name = text(form, "full_name").replace(/\s+/g, " ");
  const role = form.get("role") === "admin" ? "admin" : "member";
  const is_active = form.get("is_active") === "on";
  if (!full_name || full_name.length > 80) return fail("Enter the person's name.");
  if (id === me.id && (role !== "admin" || !is_active)) {
    return fail("You cannot remove your own administrator access. Another administrator can do it.");
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles").update({ full_name, role, is_active }).eq("id", id).select("id");
  if (error) return fail(dbMessage(error));
  if (!data?.length) return fail(TRY_AGAIN);
  revalidatePath("/", "layout");
  return done("Account updated.");
}

export async function setMemberPassword(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = text(form, "id");
  const password = String(form.get("password") ?? "");
  if (!isUuid(id)) return fail(TRY_AGAIN);
  if (password.length < 8) return fail("The password needs at least 8 characters.");
  const admin = createAdminClient();
  if (!admin) return fail(NO_KEY);
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) {
    if (error.code === "weak_password") return fail("That password is too easy to guess. Try a longer one.");
    console.error("[homevault] set password", error.message);
    return fail(TRY_AGAIN);
  }
  return done("New password set. Share it with them privately.");
}

export async function setSharedVisibility(shared: boolean): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("app_settings")
    .update({ shared_visibility: Boolean(shared), updated_at: new Date().toISOString() })
    .eq("id", true);
  if (error) return fail(dbMessage(error));
  revalidatePath("/", "layout");
  return done(shared ? "Family members can now see everyone's records." : "Family members now see only their own records.");
}
