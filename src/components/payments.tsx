"use client";

import { CircleCheckBig, Undo2 } from "lucide-react";
import { useActionState, useRef, useState, useTransition } from "react";
import { payOutstanding, undoPayment } from "@/lib/actions";
import { naira } from "@/lib/format";
import { Field, FormError, Modal, Spinner, SubmitButton, useResult, useToast } from "./client-ui";

export function PayButton({ total, items }: { total: number; items: number }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  // Reused on a retry, so one payment is only ever recorded once.
  const id = useRef<string | null>(null);
  const busy = useRef(false);
  const close = () => { setOpen(false); setError(""); };

  function pay() {
    if (busy.current) return;
    busy.current = true;
    id.current ??= crypto.randomUUID();
    const key = id.current;
    start(async () => {
      try {
        const result = await payOutstanding({ id: key, expected: total, note });
        if (result.ok) { id.current = null; setNote(""); close(); toast(result); }
        else setError(result.message);
      } catch {
        setError("No connection. Try again when you are back online. It will not be recorded twice.");
      } finally {
        busy.current = false;
      }
    });
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn min-h-13 bg-white text-lg text-forest hover:bg-cream">
        <CircleCheckBig className="size-5" aria-hidden /> Mark as cleared
      </button>
      {open && (
        <Modal title="Has this been paid?" locked={pending} onClose={close}>
          <p className="num text-4xl font-bold text-forest wrap-anywhere">{naira(total)}</p>
          <p className="mt-2 text-muted">
            Confirm only after the money has been paid to the shop, by cash or transfer.
            {items === 1 ? " The record" : ` All ${items} records`} will be marked as paid and the balance will go to ₦0.
          </p>
          <div className="mt-4">
            <Field label="Note" optional>
              {(f) => <input id={f} value={note} maxLength={200} autoComplete="off" placeholder="Cash or bank transfer" onChange={(e) => setNote(e.target.value)} className="field" />}
            </Field>
          </div>
          <div className="mt-4"><FormError>{error}</FormError></div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" disabled={pending} onClick={close} className="btn btn-quiet min-h-13">Go back</button>
            <button type="button" disabled={pending} onClick={pay} className="btn btn-primary min-h-13">
              {pending ? <><Spinner /> Saving…</> : "Yes, cleared"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function UndoForm({ id, amount, onClose }: { id: string; amount: number; onClose: () => void }) {
  const [result, action, pending] = useActionState(undoPayment, null);
  useResult(result, onClose);
  return (
    <Modal title={`Undo this ${naira(amount)} payment?`} onClose={onClose} locked={pending}>
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={id} />
        <p className="text-muted">Its records go back to the outstanding balance. The payment stays in the history, marked as undone.</p>
        <Field label="Reason">
          {(f) => <input id={f} name="reason" required maxLength={300} autoComplete="off" placeholder="Pressed by mistake" className="field" />}
        </Field>
        <FormError>{result && !result.ok && result.message}</FormError>
        <SubmitButton pending={pending} className="btn-danger min-h-13 w-full">Undo payment</SubmitButton>
      </form>
    </Modal>
  );
}

export function UndoButton({ id, amount }: { id: string; amount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-quiet text-sm"><Undo2 className="size-4" aria-hidden /> Undo</button>
      {open && <UndoForm id={id} amount={amount} onClose={() => setOpen(false)} />}
    </>
  );
}
