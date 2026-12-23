"use client";

import { Copy, KeyRound, Pencil, UserPlus } from "lucide-react";
import { useActionState, useState } from "react";
import { createMember, setMemberPassword, updateMember } from "@/lib/actions";
import type { Profile } from "@/lib/types";
import { Field, FormError, Modal, SubmitButton, useResult, useToast } from "./client-ui";

/** Easy to read out loud: no 0/O or 1/l. */
function makePassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = Array.from(bytes, (b) => letters[b % letters.length]).join("");
  return chars.match(/.{4}/g)!.join("-");
}

function PasswordToShare({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field label="Password" hint="At least 8 characters. They can change it in Settings.">
      {(id) => (
        <div className="flex gap-2">
          <input id={id} name="password" required minLength={8} autoComplete="off" autoCapitalize="none" spellCheck={false}
            value={value} onChange={(e) => onChange(e.target.value)} className="field num" />
          <button type="button" onClick={() => onChange(makePassword())} className="btn btn-quiet shrink-0">Suggest</button>
        </div>
      )}
    </Field>
  );
}

function ShareDetails({ intro, email, password, onClose }: { intro: string; email: string; password: string; onClose: () => void }) {
  const toast = useToast();
  const text = `HOMEVAULT login\n${window.location.origin}\nEmail: ${email}\nPassword: ${password}`;
  return (
    <div className="space-y-4">
      <p>{intro} Send these details to them privately. The password will not be shown again.</p>
      <pre className="rounded-2xl bg-cream p-4 font-sans whitespace-pre-wrap wrap-anywhere">{text}</pre>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn btn-quiet" onClick={async () => {
          try { await navigator.clipboard.writeText(text); toast({ ok: true, message: "Login details copied." }); }
          catch { toast({ ok: false, message: "Copying is blocked. Press and hold the text to copy it." }); }
        }}><Copy className="size-4.5" aria-hidden /> Copy</button>
        <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}

const RoleField = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <Field label="Access" hint={value === "admin" ? "Sees all records and can correct them and manage accounts." : "Records collections and sees their own history."}>
    {(id) => (
      <select id={id} name="role" value={value} onChange={(e) => onChange(e.target.value)} className="field">
        <option value="member">Family member</option><option value="admin">Administrator</option>
      </select>
    )}
  </Field>
);

function AddMember({ onClose }: { onClose: () => void }) {
  const [result, action, pending] = useActionState(createMember, null);
  useResult(result);
  const [v, setV] = useState({ name: "", email: "", password: "", role: "member" });
  const set = (key: keyof typeof v) => (value: string) => setV((old) => ({ ...old, [key]: value }));
  return (
    <Modal title={result?.ok ? "Login created" : "Add family member"} onClose={onClose} locked={pending}>
      {result?.ok ? <ShareDetails intro={result.message} email={v.email} password={v.password} onClose={onClose} /> : (
        <form action={action} className="space-y-4">
          <Field label="Name">{(id) => <input id={id} name="full_name" required maxLength={80} autoComplete="off" value={v.name} onChange={(e) => set("name")(e.target.value)} className="field" />}</Field>
          <Field label="Email">{(id) => <input id={id} name="email" type="email" required autoComplete="off" autoCapitalize="none" value={v.email} onChange={(e) => set("email")(e.target.value)} className="field" />}</Field>
          <PasswordToShare value={v.password} onChange={set("password")} />
          <RoleField value={v.role} onChange={set("role")} />
          <FormError>{result && !result.ok && result.message}</FormError>
          <SubmitButton pending={pending} busy="Creating…" className="btn-primary min-h-13 w-full">Create login</SubmitButton>
        </form>
      )}
    </Modal>
  );
}

function EditMember({ m, self, onClose }: { m: Profile; self: boolean; onClose: () => void }) {
  const [result, action, pending] = useActionState(updateMember, null);
  useResult(result, onClose);
  const [name, setName] = useState(m.full_name);
  const [role, setRole] = useState<string>(m.role);
  const [active, setActive] = useState(m.is_active);
  const promoting = role === "admin" && m.role !== "admin";
  const pausing = m.is_active && !active;
  return (
    <Modal title="Edit account" onClose={onClose} locked={pending}>
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={m.id} />
        <Field label="Name">{(id) => <input id={id} name="full_name" required maxLength={80} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} className="field" />}</Field>
        {self ? <><input type="hidden" name="role" value="admin" /><input type="hidden" name="is_active" value="on" /></> : (
          <>
            <RoleField value={role} onChange={setRole} />
            <label className="flex min-h-13 items-center gap-3 rounded-2xl bg-cream px-4 py-3">
              <input type="checkbox" name="is_active" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-6 shrink-0 accent-forest" />
              <span><strong className="block">Account is active</strong><span className="text-sm text-muted">Switch off to stop this person using HOMEVAULT.</span></span>
            </label>
          </>
        )}
        {(promoting || pausing) && (
          <p role="status" className="rounded-xl bg-sand px-3.5 py-3 text-sm font-medium text-bark">
            {pausing ? `${m.full_name} will lose access immediately. Their past records are kept.`
              : `${m.full_name} will be able to see every record, correct or void them, and manage accounts.`}
          </p>
        )}
        <FormError>{result && !result.ok && result.message}</FormError>
        <SubmitButton pending={pending} className={`${pausing ? "btn-danger" : "btn-primary"} min-h-13 w-full`}>
          {pausing ? "Save and switch off account" : promoting ? "Save and make administrator" : "Save changes"}
        </SubmitButton>
      </form>
    </Modal>
  );
}

function NewPassword({ m, onClose }: { m: Profile; onClose: () => void }) {
  const [result, action, pending] = useActionState(setMemberPassword, null);
  useResult(result);
  const [password, setPassword] = useState("");
  return (
    <Modal title={`New password for ${m.full_name}`} onClose={onClose} locked={pending}>
      {result?.ok ? <ShareDetails intro="The old password no longer works." email={m.email} password={password} onClose={onClose} /> : (
        <form action={action} className="space-y-4">
          <input type="hidden" name="id" value={m.id} />
          <PasswordToShare value={password} onChange={setPassword} />
          <FormError>{result && !result.ok && result.message}</FormError>
          <SubmitButton pending={pending} className="btn-primary min-h-13 w-full">Set new password</SubmitButton>
        </form>
      )}
    </Modal>
  );
}

export function AddMemberButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn btn-primary" onClick={() => setOpen(true)}><UserPlus className="size-5" aria-hidden /> Add family member</button>
      {open && <AddMember onClose={() => setOpen(false)} />}
    </>
  );
}

export function MemberActions({ m, self }: { m: Profile; self: boolean }) {
  const [open, setOpen] = useState<"edit" | "password" | null>(null);
  const close = () => setOpen(null);
  return (
    <div className="flex gap-2">
      <button className="btn btn-quiet flex-1 px-4 text-sm" onClick={() => setOpen("edit")} aria-label={`Edit ${m.full_name}`}><Pencil className="size-4" aria-hidden /> Edit</button>
      {!self && <button className="btn btn-quiet flex-1 px-4 text-sm" onClick={() => setOpen("password")} aria-label={`New password for ${m.full_name}`}><KeyRound className="size-4" aria-hidden /> Password</button>}
      {open === "edit" && <EditMember m={m} self={self} onClose={close} />}
      {open === "password" && <NewPassword m={m} onClose={close} />}
    </div>
  );
}
