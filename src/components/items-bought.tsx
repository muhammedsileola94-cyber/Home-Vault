"use client";

import { ShoppingCart, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { addPurchaseItem, removePurchaseItem } from "@/lib/actions";
import { naira } from "@/lib/format";
import type { PurchaseItem } from "@/lib/types";
import { formatAmountInput, parseAmount } from "@/lib/validation";
import { Field, FormError, Modal, Spinner, SubmitButton, useToast } from "./client-ui";

const EMPTY = { item: "", price: "", quantity: "" };

function AddItem({ transactionId }: { transactionId: string }) {
  const toast = useToast();
  const [v, setV] = useState(EMPTY);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  // Reused on a retry, so one item is only ever saved once.
  const id = useRef<string | null>(null);
  const busy = useRef(false);
  const first = useRef<HTMLInputElement>(null);
  const set = (key: keyof typeof v, value: string) => { setV((old) => ({ ...old, [key]: value })); setError(""); };

  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (busy.current) return;
      if (!v.item.trim()) return setError("Enter the item you bought.");
      const price = parseAmount(v.price);
      if (price.error !== undefined) return setError(price.error.replace("amount collected", "price you paid").replace("amount", "price"));
      busy.current = true;
      id.current ??= crypto.randomUUID();
      const key = id.current;
      start(async () => {
        try {
          const result = await addPurchaseItem({ id: key, transactionId, ...v });
          if (result.ok) { id.current = null; setV(EMPTY); toast(result); first.current?.focus(); }
          else setError(result.message);
        } catch {
          setError("No connection. Try again when you are back online. The item will not be saved twice.");
        } finally {
          busy.current = false;
        }
      });
    }}>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 sm:col-span-1">
          <Field label="Item bought">
            {(f) => <input id={f} ref={first} value={v.item} maxLength={100} autoComplete="off" placeholder="Pepper, bread, onions" onChange={(e) => set("item", e.target.value)} className="field" />}
          </Field>
        </div>
        <Field label="Price paid (₦)">
          {(f) => <input id={f} value={v.price} inputMode="decimal" autoComplete="off" placeholder="0" onChange={(e) => set("price", formatAmountInput(e.target.value))} className="field num font-semibold" />}
        </Field>
        <div className="sm:col-span-2">
          <Field label="How much" optional>
            {(f) => <input id={f} value={v.quantity} maxLength={40} autoComplete="off" placeholder="2 loaves" onChange={(e) => set("quantity", e.target.value)} className="field" />}
          </Field>
        </div>
      </div>
      <FormError>{error}</FormError>
      <SubmitButton pending={pending} className="btn-primary min-h-13 w-full">Add item</SubmitButton>
    </form>
  );
}

export function ItemsBought({ transactionId, cash, items, canEdit }: {
  transactionId: string; cash: number; items: PurchaseItem[]; canEdit: boolean;
}) {
  const toast = useToast();
  const [removing, setRemoving] = useState<PurchaseItem | null>(null);
  const [pending, start] = useTransition();
  const kept = items.filter((i) => !i.removed_at);
  // Work in kobo so decimals add up exactly.
  const spent = kept.reduce((sum, i) => sum + Math.round(Number(i.price) * 100), 0) / 100;
  const left = Math.round((cash - spent) * 100) / 100;
  const line = "flex items-baseline justify-between gap-4 py-2.5";

  return (
    <section id="items" className="card mt-4 scroll-mt-20 p-5 sm:p-7">
      <h2 className="text-lg font-bold text-deep">Items bought with this cash</h2>
      {items.length === 0 ? (
        <p className="mt-1 text-muted">
          {canEdit ? "List what the money was spent on, with the price of each item." : "No items have been listed."}
        </p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-beige border-y border-beige">
            {items.map((i) => (
              <li key={i.id} className="flex min-h-14 items-center gap-3 py-2">
                <span className={`min-w-0 flex-1 wrap-anywhere ${i.removed_at ? "text-muted line-through" : ""}`}>
                  <span className="font-medium">{i.item_name}</span>
                  {i.quantity && <span className="text-muted">, {i.quantity}</span>}
                </span>
                {i.removed_at && <span className="text-sm text-danger">Removed</span>}
                <span className={`num font-semibold ${i.removed_at ? "text-muted line-through" : ""}`}>{naira(i.price)}</span>
                {canEdit && !i.removed_at && (
                  <button type="button" onClick={() => setRemoving(i)} aria-label={`Remove ${i.item_name}`}
                    className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-cream hover:text-danger">
                    <Trash2 className="size-4.5" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <dl className="num mt-2">
            <div className={line}><dt className="text-muted">Cash collected</dt><dd className="font-semibold">{naira(cash)}</dd></div>
            <div className={line}><dt className="text-muted">Items bought</dt><dd className="font-semibold">{naira(spent)}</dd></div>
            <div className={`${line} text-lg font-bold ${left < 0 ? "text-danger" : "text-deep"}`}>
              <dt>{left > 0 ? "Left over" : left < 0 ? "Spent more than collected" : "Fully accounted for"}</dt>
              <dd className="double-rule">{naira(Math.abs(left))}</dd>
            </div>
          </dl>
        </>
      )}
      {canEdit && <div className="mt-5 border-t border-beige pt-5"><AddItem transactionId={transactionId} /></div>}

      {removing && (
        <Modal title="Remove this item?" locked={pending} onClose={() => setRemoving(null)}>
          <p className="wrap-anywhere"><strong>{removing.item_name}, {naira(removing.price)}</strong></p>
          <p className="mt-2 text-muted">It will stop counting, but stays on the list crossed out. To fix a mistake, remove it and add it again.</p>
          <button type="button" disabled={pending} className="btn btn-danger mt-5 min-h-13 w-full" onClick={() => start(async () => {
            try {
              toast(await removePurchaseItem(removing.id));
              setRemoving(null);
            } catch {
              toast({ ok: false, message: "No connection. Please try again." });
            }
          })}>{pending ? <><Spinner /> Removing…</> : "Remove item"}</button>
        </Modal>
      )}
    </section>
  );
}

export function ItemsHint() {
  return <span className="inline-flex items-center gap-2"><ShoppingCart className="size-5" aria-hidden /> Add items bought</span>;
}
