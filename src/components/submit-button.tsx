"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

/** A form's button that can't be pressed twice while it's working. */
export function SubmitButton({ children, className, busy = "Saving…" }: { children: React.ReactNode; className?: string; busy?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={`disabled:opacity-50 ${className ?? ""}`}>
      {pending ? busy : children}
    </button>
  );
}

/** A form's button for something that can't be undone: the first press asks, the second does it. */
export function ConfirmButton({ children, question, yes, className }: { children: React.ReactNode; question: string; yes: string; className?: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} className={className}>
        {children}
      </button>
    );
  return (
    <span role="group" aria-label={question} className="flex flex-wrap items-center gap-3 text-sm">
      <span className="font-semibold">{question}</span>
      <SubmitButton busy="One moment…" className="rounded-full bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800">{yes}</SubmitButton>
      <button type="button" autoFocus onClick={() => setAsking(false)} className="rounded-full border border-ink/15 px-4 py-2 font-semibold hover:border-ink">
        Keep it
      </button>
    </span>
  );
}
