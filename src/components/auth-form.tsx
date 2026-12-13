"use client";

import Link from "next/link";
import { useActionState } from "react";

type Action = (state: { error?: string }, form: FormData) => Promise<{ error?: string }>;

export function AuthForm({ mode, action, next }: { mode: "login" | "signup"; action: Action; next: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const signup = mode === "signup";
  return (
    <section className="mx-auto max-w-md px-4 py-20 sm:px-6">
      <h1 className="font-display text-4xl">{signup ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 text-muted">
        {signup ? "Track orders, manage subscriptions and leave reviews." : "Log in to see your orders and subscriptions."}
      </p>
      <form action={formAction} className="mt-8 space-y-4">
        <input type="hidden" name="next" value={next} />
        {signup && (
          <div>
            <label htmlFor="name" className="label">Name</label>
            <input id="name" name="name" className="input" autoComplete="name" required />
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" className="input" autoComplete="email" required />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            className="input"
            minLength={signup ? 8 : undefined}
            autoComplete={signup ? "new-password" : "current-password"}
            required
          />
        </div>
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        <button disabled={pending} className="btn-primary w-full py-4">
          {pending ? "One moment…" : signup ? "Create account" : "Log in"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {signup ? "Already have an account? " : "New here? "}
        <Link href={`/${signup ? "login" : "signup"}?next=${encodeURIComponent(next)}`} className="font-semibold text-rose-deep underline">
          {signup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
