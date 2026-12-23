"use client";

import { CircleAlert, CircleCheck, Eye, EyeOff, LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import type { ActionResult } from "@/lib/types";

// ------------------------------------------------------------ Notifications

const ToastContext = createContext<(r: ActionResult) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<(ActionResult & { key: number }) | null>(null);
  const show = useCallback((r: ActionResult) => setToast({ ...r, key: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.ok ? 4500 : 8000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-50 flex justify-center">
        {toast && (
          <div key={toast.key} className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl py-2 pl-4 pr-2 font-medium text-white shadow-lg ${
            toast.ok ? "bg-deep" : "bg-danger"
          }`}>
            {toast.ok ? <CircleCheck className="size-5 shrink-0" aria-hidden /> : <CircleAlert className="size-5 shrink-0" aria-hidden />}
            <span>{toast.message}</span>
            <button type="button" onClick={() => setToast(null)} aria-label="Close message" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/15">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </ToastContext>
  );
}

// ------------------------------------------------------------------- Pieces

export function Spinner() {
  return <LoaderCircle className="size-5 animate-spin" aria-hidden />;
}

export function SubmitButton({ pending, className = "btn-primary", children, busy = "Saving…" }: {
  pending: boolean; className?: string; children: React.ReactNode; busy?: string;
}) {
  return (
    <button type="submit" disabled={pending} className={`btn ${className}`}>
      {pending ? <><Spinner /> {busy}</> : children}
    </button>
  );
}

export function FormError({ children, id }: { children?: React.ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-2 rounded-xl bg-[#f8e6e1] px-3.5 py-3 text-sm font-medium text-danger">
      <CircleAlert className="mt-px size-4.5 shrink-0" aria-hidden /> {children}
    </p>
  );
}

export function Field({ label, optional, hint, children }: {
  label: string; optional?: boolean; hint?: string; children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold text-bark">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children(id)}
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function PasswordField({ label, name, autoComplete, hint }: {
  label: string; name: string; autoComplete: string; hint?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <div className="relative">
          <input id={id} name={name} type={shown ? "text" : "password"} autoComplete={autoComplete} required
            minLength={autoComplete === "new-password" ? 8 : undefined} className="field pr-13" />
          <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"}
            className="absolute inset-y-1 right-1 grid w-11 place-items-center rounded-xl text-muted hover:text-deep">
            {shown ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        </div>
      )}
    </Field>
  );
}

export function Modal({ title, onClose, children, locked = false }: {
  title: string; onClose: () => void; children: React.ReactNode; locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); if (!locked) onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current && !locked) onClose(); }}
      className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl bg-white p-0 text-ink shadow-xl"
    >
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-bold text-deep">{title}</h2>
          <button type="button" onClick={onClose} disabled={locked} aria-label="Close"
            className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-cream">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Shows an action's result as a notification and, when it worked, runs onDone. */
export function useResult(result: ActionResult | null, onDone?: () => void) {
  const toast = useToast();
  const callback = useRef(onDone);
  useEffect(() => { callback.current = onDone; });
  useEffect(() => {
    if (!result?.ok) return;
    toast(result);
    callback.current?.();
  }, [result, toast]);
}

/** Keeps a parent's open dashboard current without a manual refresh. */
export function AutoRefresh({ seconds = 45 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = setInterval(refresh, seconds * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [router, seconds]);
  return null;
}
