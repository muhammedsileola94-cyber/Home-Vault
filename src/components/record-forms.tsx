"use client";

import { Check, Clock, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { recordCash, recordFood } from "@/lib/actions";
import { formatDateTime } from "@/lib/dates";
import { ItemsHint } from "./items-bought";
import { naira, quantity } from "@/lib/format";
import type { ActionResult } from "@/lib/types";
import { UNITS, formatAmountInput, parseAmount, parseFood, parseQuantity } from "@/lib/validation";
import { Field, FormError, Modal, SubmitButton, Spinner, useToast } from "./client-ui";

const QUICK = [500, 1000, 2000, 5000];

/** Sends one record. The same id is reused on a retry, so it is only ever saved once. */
function useRecorder() {
  const toast = useToast();
  const id = useRef<string | null>(null);
  const busy = useRef(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [savedId, setSavedId] = useState("");

  function submit(send: (id: string) => Promise<ActionResult>, summary: string) {
    if (busy.current) return;
    busy.current = true;
    id.current ??= crypto.randomUUID();
    const key = id.current;
    start(async () => {
      try {
        const result = await send(key);
        if (result.ok) { id.current = null; setError(""); setSavedId(key); setSaved(summary); }
        else setError(result.message);
        toast(result);
      } catch {
        setError("No connection. Your entry is still here: try again when you are back online. It will not be saved twice.");
      } finally {
        busy.current = false;
      }
    });
  }
  return { pending, error, setError, saved, savedId, setSaved, submit };
}

function WhoAndWhen({ name }: { name: string }) {
  const [now, setNow] = useState("");
  useEffect(() => {
    const tick = () => setNow(formatDateTime(new Date().toISOString()));
    tick();
    const timer = setInterval(tick, 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <dl className="divide-y divide-beige rounded-2xl bg-cream px-4">
      <div className="flex items-center gap-3 py-3">
        <UserRound className="size-5 text-forest" aria-hidden /><dt className="text-muted">Collected by</dt>
        <dd className="ml-auto text-right font-semibold">{name}</dd>
      </div>
      <div className="flex items-center gap-3 py-3">
        <Clock className="size-5 text-forest" aria-hidden /><dt className="text-muted">Time</dt>
        <dd className="num ml-auto min-h-6 text-right font-semibold">{now}</dd>
      </div>
    </dl>
  );
}

function Saved({ summary, again, onAgain, colour, itemsHref }: { itemsHref?: string; summary: string; again: string; onAgain: () => void; colour: string }) {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <span className={`mx-auto grid size-16 place-items-center rounded-full text-white ${colour}`}><Check className="size-8" aria-hidden /></span>
      <h2 className="mt-5 text-2xl font-bold text-deep">Saved</h2>
      <p className="mt-1 text-lg text-muted wrap-anywhere">{summary}</p>
      <div className="mt-7 flex flex-col gap-3">
        {itemsHref && <Link href={itemsHref} className="btn btn-primary min-h-13"><ItemsHint /></Link>}
        <button type="button" onClick={onAgain} className={`btn ${itemsHref ? "btn-quiet" : "btn-primary"} min-h-13`}>{again}</button>
        <Link href="/" className="btn btn-quiet min-h-13">Go to dashboard</Link>
      </div>
    </div>
  );
}

export function CashForm({ name }: { name: string }) {
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [confirming, setConfirming] = useState(false);
  const r = useRecorder();

  if (r.saved) {
    return <Saved summary={r.saved} again="Record more cash" colour="bg-forest" itemsHref={`/transactions/${r.savedId}#items`}
      onAgain={() => { setAmount(""); setDescription(""); r.setSaved(""); }} />;
  }

  const parsed = parseAmount(amount);
  const label = naira(parsed.value ?? 0);
  return (
    <form noValidate className="card mx-auto max-w-lg overflow-hidden" onSubmit={(e) => {
      e.preventDefault();
      if (parsed.error !== undefined) return r.setError(parsed.error);
      r.setError("");
      setConfirming(true);
    }}>
      <div className="bg-forest px-5 pb-6 pt-5 text-white sm:px-6">
        <label htmlFor="amount" className="font-semibold">Amount collected</label>
        <div className="mt-2 flex items-center gap-3 border-b-2 border-white/40 focus-within:border-white">
          <span className="rounded-full bg-white px-3 py-1 text-xl font-bold text-forest" aria-hidden>₦</span>
          <input id="amount" inputMode="decimal" autoComplete="off" autoFocus placeholder="0" value={amount}
            aria-invalid={Boolean(r.error)} aria-describedby="cash-error"
            onChange={(e) => { setAmount(formatAmountInput(e.target.value)); r.setError(""); }}
            className="num w-full min-w-0 bg-transparent py-2 text-5xl font-bold tracking-tight outline-none placeholder:text-white/40" />
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2" role="group" aria-label="Quick amounts">
          {QUICK.map((q) => (
            <button key={q} type="button" onClick={() => { setAmount(formatAmountInput(String(q))); r.setError(""); }}
              className="num min-h-11 rounded-xl bg-white/12 font-semibold hover:bg-white/25">{naira(q)}</button>
          ))}
        </div>
      </div>
      <div className="space-y-5 p-5 sm:p-6">
        <Field label="Purpose" optional>
          {(id) => <input id={id} value={description} maxLength={300} autoComplete="off" onChange={(e) => setDescription(e.target.value)}
            placeholder="Transport, school fees, house money" className="field" />}
        </Field>
        <WhoAndWhen name={name} />
        {!confirming && <FormError id="cash-error">{r.error}</FormError>}
        <button type="submit" className="btn btn-primary min-h-14 w-full text-lg">Continue</button>
      </div>

      {confirming && (
        <Modal title="Is this correct?" locked={r.pending} onClose={() => setConfirming(false)}>
          <p className="text-muted">{name} is collecting</p>
          <p className="num mt-1 text-4xl font-bold text-forest wrap-anywhere">{label}</p>
          {description.trim() && <p className="mt-2 wrap-anywhere">For: {description.trim()}</p>}
          <div className="mt-4"><FormError>{r.error}</FormError></div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" disabled={r.pending} onClick={() => setConfirming(false)} className="btn btn-quiet min-h-13">Go back</button>
            <button type="button" autoFocus disabled={r.pending} className="btn btn-primary min-h-13"
              onClick={() => r.submit(async (id) => {
                const result = await recordCash({ id, amount, description });
                if (result.ok) setConfirming(false);
                return result;
              }, `${label} collected by ${name}`)}>
              {r.pending ? <><Spinner /> Saving…</> : "Yes, save it"}
            </button>
          </div>
        </Modal>
      )}
    </form>
  );
}

export function UnitFields({ unit, otherUnit, onUnit, onOther }: {
  unit: string; otherUnit: string; onUnit: (v: string) => void; onOther: (v: string) => void;
}) {
  return (
    <>
      <Field label="Unit">
        {(id) => (
          <select id={id} name="unit" value={unit} onChange={(e) => onUnit(e.target.value)} className="field">
            {UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
          </select>
        )}
      </Field>
      {unit === "Other" && (
        <div className="col-span-2">
          <Field label="Which unit?" optional>
            {(id) => <input id={id} name="otherUnit" value={otherUnit} maxLength={30} autoComplete="off" onChange={(e) => onOther(e.target.value)}
              placeholder="Tubers, paint, crates" className="field" />}
          </Field>
        </div>
      )}
    </>
  );
}

const EMPTY = { item: "", price: "", quantity: "", unit: "Pieces", otherUnit: "", description: "" };

export function FoodForm({ name, suggestions }: { name: string; suggestions: string[] }) {
  const [form, setForm] = useState(EMPTY);
  const r = useRecorder();
  const set = (key: keyof typeof EMPTY) => (value: string) => { setForm((f) => ({ ...f, [key]: value })); r.setError(""); };

  if (r.saved) {
    return <Saved summary={r.saved} again="Record another food item" colour="bg-warm"
      onAgain={() => { setForm(EMPTY); r.setSaved(""); }} />;
  }

  return (
    <form noValidate className="card mx-auto max-w-lg overflow-hidden" onSubmit={(e) => {
      e.preventDefault();
      const food = parseFood(form);
      if (!food.value) return r.setError(food.error!);
      const qty = parseQuantity(form.quantity);
      if (qty.error !== undefined) return r.setError(qty.error);
      const price = parseAmount(form.price);
      if (price.error !== undefined) return r.setError(form.price ? "The price must be more than zero." : "Enter the price.");
      r.submit((id) => recordFood({ id, ...form }), `${food.value.item}, ${quantity(qty.value, food.value.unit)}, ${naira(price.value)}, collected by ${name}`);
    }}>
      <div className="bg-warm px-5 pb-6 pt-5 text-white sm:px-6">
        <label htmlFor="item" className="font-semibold">Food item</label>
        <input id="item" list="items" autoComplete="off" autoFocus maxLength={100} placeholder="Rice, eggs, bread" value={form.item}
          onChange={(e) => set("item")(e.target.value)}
          className="mt-1 w-full border-b-2 border-white/50 bg-transparent py-2 text-3xl font-bold tracking-tight outline-none placeholder:text-white/60 focus:border-white" />
        <datalist id="items">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      <div className="space-y-5 p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5">
          <Field label="Quantity">
            {(id) => <input id={id} inputMode="decimal" autoComplete="off" placeholder="0" value={form.quantity}
              onChange={(e) => set("quantity")(e.target.value.replace(/[^\d.,]/g, ""))} className="field num font-semibold" />}
          </Field>
          <UnitFields unit={form.unit} otherUnit={form.otherUnit} onUnit={set("unit")} onOther={set("otherUnit")} />
        </div>
        <Field label="Total price (₦)" hint="For everything you took, not for just one.">
          {(id) => <input id={id} inputMode="decimal" autoComplete="off" placeholder="0" value={form.price}
            onChange={(e) => set("price")(formatAmountInput(e.target.value))} className="field num text-xl font-bold" />}
        </Field>
        <Field label="Description" optional>
          {(id) => <input id={id} value={form.description} maxLength={300} autoComplete="off" onChange={(e) => set("description")(e.target.value)}
            placeholder="Brand, size or reason" className="field" />}
        </Field>
        <WhoAndWhen name={name} />
        <FormError>{r.error}</FormError>
        <SubmitButton pending={r.pending} className="btn-primary min-h-14 w-full text-lg">Save food item</SubmitButton>
      </div>
    </form>
  );
}
