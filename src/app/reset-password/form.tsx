"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { setNewPassword } from "./actions";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(setNewPassword, {});
  return (
    <form action={action} className="mt-8 space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className="label">New password</label>
        <input id="password" name="password" type="password" className="input" minLength={8} autoComplete="new-password" aria-describedby="password-hint" required />
        <p id="password-hint" className="mt-1 text-xs text-muted">At least 8 characters.</p>
      </div>
      <FormError>{state.error}</FormError>
      <button disabled={pending} className="btn-primary w-full py-4">{pending ? "One moment…" : "Save new password"}</button>
    </form>
  );
}
