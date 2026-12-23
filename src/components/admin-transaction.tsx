"use client";

import { Ban, Pencil, RotateCcw } from "lucide-react";
import { useActionState, useState } from "react";
import { correctTransaction, setTransactionStatus } from "@/lib/actions";
import { titleOf, valueOf } from "@/lib/format";
import type { Transaction } from "@/lib/types";
import { UNITS, formatAmountInput } from "@/lib/validation";
import { Field, FormError, Modal, SubmitButton, useResult } from "./client-ui";
import { UnitFields } from "./record-forms";

const Reason = ({ placeholder }: { placeholder: string }) => (
  <Field label="Reason" hint="Kept in the change history.">
    {(id) => <input id={id} name="reason" required maxLength={300} autoComplete="off" placeholder={placeholder} className="field" />}
  </Field>
);

function CorrectForm({ t, onClose }: { t: Transaction; onClose: () => void }) {
  const [result, action, pending] = useActionState(correctTransaction, null);
  useResult(result, onClose);
  const known = UNITS.some((u) => u.value === t.unit);
  // Controlled, so a refused correction does not lose what was typed.
  const [v, setV] = useState({
    amount: formatAmountInput(String(t.amount ?? "")), price: formatAmountInput(String(t.price ?? "")), item: t.item_name ?? "", quantity: String(Number(t.quantity ?? 0)),
    unit: known ? t.unit! : "Other", otherUnit: known ? "" : (t.unit ?? ""), description: t.description ?? "",
  });
  const set = (key: keyof typeof v) => (value: string) => setV((old) => ({ ...old, [key]: value }));
  return (
    <Modal title="Correct this record" onClose={onClose} locked={pending}>
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={t.id} />
        <input type="hidden" name="type" value={t.transaction_type} />
        {t.transaction_type === "cash" ? (
          <Field label="Amount (₦)" hint={t.payment_id ? "Already paid, so the amount cannot change." : undefined}>
            {(id) => <input id={id} name="amount" inputMode="decimal" required readOnly={Boolean(t.payment_id)} value={v.amount}
              onChange={(e) => set("amount")(formatAmountInput(e.target.value))} className="field num text-lg font-semibold read-only:bg-cream" />}
          </Field>
        ) : (
          <>
            <Field label="Food item">
              {(id) => <input id={id} name="item" required maxLength={100} value={v.item} onChange={(e) => set("item")(e.target.value)} className="field" />}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Quantity">
                {(id) => <input id={id} name="quantity" inputMode="decimal" required value={v.quantity} onChange={(e) => set("quantity")(e.target.value)} className="field num" />}
              </Field>
              <UnitFields unit={v.unit} otherUnit={v.otherUnit} onUnit={set("unit")} onOther={set("otherUnit")} />
            </div>
            <Field label="Total price (₦)" hint={t.payment_id ? "Already paid, so the price cannot change." : undefined}>
              {(id) => <input id={id} name="price" inputMode="decimal" readOnly={Boolean(t.payment_id)} value={v.price}
                onChange={(e) => set("price")(formatAmountInput(e.target.value))} className="field num font-semibold read-only:bg-cream" />}
            </Field>
          </>
        )}
        <Field label={t.transaction_type === "cash" ? "Purpose" : "Description"} optional>
          {(id) => <input id={id} name="description" maxLength={300} value={v.description} onChange={(e) => set("description")(e.target.value)} className="field" />}
        </Field>
        <Reason placeholder="Typed the wrong amount" />
        <FormError>{result && !result.ok && result.message}</FormError>
        <SubmitButton pending={pending} className="btn-primary min-h-13 w-full">Save correction</SubmitButton>
      </form>
    </Modal>
  );
}

function StatusForm({ t, onClose }: { t: Transaction; onClose: () => void }) {
  const [result, action, pending] = useActionState(setTransactionStatus, null);
  useResult(result, onClose);
  const voiding = t.status === "active";
  return (
    <Modal title={voiding ? "Void this record?" : "Restore this record?"} onClose={onClose} locked={pending}>
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={t.id} />
        <input type="hidden" name="status" value={voiding ? "voided" : "active"} />
        <p className="wrap-anywhere"><strong>{titleOf(t)}, {valueOf(t)}</strong></p>
        <p className="text-muted">
          {voiding ? "It will stop counting in the totals. The record stays in the history, marked as voided, and you can restore it later."
            : "It will count in the totals again."}
        </p>
        <Reason placeholder={voiding ? "Recorded twice" : "Voided by mistake"} />
        <FormError>{result && !result.ok && result.message}</FormError>
        <SubmitButton pending={pending} className={`${voiding ? "btn-danger" : "btn-primary"} min-h-13 w-full`}>
          {voiding ? "Void record" : "Restore record"}
        </SubmitButton>
      </form>
    </Modal>
  );
}

export function AdminActions({ t }: { t: Transaction }) {
  const [open, setOpen] = useState<"correct" | "status" | null>(null);
  const close = () => setOpen(null);
  return (
    <div className="flex flex-wrap gap-3">
      {t.status === "active" ? (
        <>
          <button className="btn btn-quiet" onClick={() => setOpen("correct")}><Pencil className="size-4.5" aria-hidden /> Correct</button>
          <button className="btn btn-quiet text-danger" onClick={() => setOpen("status")}><Ban className="size-4.5" aria-hidden /> Void</button>
        </>
      ) : (
        <button className="btn btn-quiet" onClick={() => setOpen("status")}><RotateCcw className="size-4.5" aria-hidden /> Restore</button>
      )}
      {open === "correct" && <CorrectForm t={t} onClose={close} />}
      {open === "status" && <StatusForm t={t} onClose={close} />}
    </div>
  );
}
