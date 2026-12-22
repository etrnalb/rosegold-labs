"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { requestReset } from "./actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestReset, {});
  if (state.sentTo)
    return (
      <div role="status" className="mt-8 rounded-3xl bg-blush/70 p-6">
        <p className="font-display text-xl">Check your email</p>
        <p className="mt-2 text-sm text-muted">
          If there&apos;s an account for <strong className="text-ink">{state.sentTo}</strong>, we&apos;ve sent a link to choose a new password. It works once,
          for an hour. Nothing after a few minutes? Check your spam folder.
        </p>
      </div>
    );
  return (
    <form action={action} className="mt-8 space-y-4">
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" defaultValue={state.typed} required />
      </div>
      <FormError>{state.error}</FormError>
      <button disabled={pending} className="btn-primary w-full py-4">{pending ? "One moment…" : "Email me a link"}</button>
    </form>
  );
}
