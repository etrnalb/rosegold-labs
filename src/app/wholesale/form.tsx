"use client";

import { useActionState } from "react";
import { FormError } from "@/components/form-error";
import { submitInquiry } from "./actions";
import { isPreview } from "@/lib/preview";
import { store } from "@/lib/config";

export function InquiryForm() {
  const [state, action, pending] = useActionState(submitInquiry, {});
  const typed = state.typed ?? {};
  if (isPreview) return <MailtoInquiryForm />;
  if (state.ok)
    return (
      <div role="status" className="rounded-3xl bg-blush/70 p-8 text-center">
        <p className="font-display text-3xl">Thank you!</p>
        <p className="mt-2 text-muted">We got your inquiry and will reply by email within a few business days.</p>
      </div>
    );
  return (
    <form action={action} className="space-y-4 rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
      <div className="hidden" aria-hidden="true">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="name">Your name</label><input id="name" name="name" defaultValue={typed.name} className="input" required autoComplete="name" /></div>
        <div><label className="label" htmlFor="business">Shop / spa name</label><input id="business" name="business" defaultValue={typed.business} className="input" required autoComplete="organization" /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" defaultValue={typed.email} type="email" className="input" required autoComplete="email" /></div>
        <div><label className="label" htmlFor="phone">Phone (optional)</label><input id="phone" name="phone" defaultValue={typed.phone} type="tel" className="input" autoComplete="tel" /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="interest">Interested in</label>
          <select id="interest" name="interest" className="input" key={typed.interest} defaultValue={typed.interest ?? "wholesale"}>
            <option value="wholesale">Wholesale (our label)</option>
            <option value="private-label">Private label (your label)</option>
            <option value="both">Not sure yet / both</option>
          </select>
        </div>
        <div><label className="label" htmlFor="quantity">Estimated quantity</label><input id="quantity" name="quantity" defaultValue={typed.quantity} className="input" placeholder="e.g. 24 bars to start" required /></div>
      </div>
      <div><label className="label" htmlFor="scents">Scents &amp; sizes you&apos;re interested in</label><input id="scents" name="scents" defaultValue={typed.scents} className="input" placeholder="e.g. Lavender and Rose, 2 oz" /></div>
      <div><label className="label" htmlFor="message">Anything else?</label><textarea id="message" name="message" defaultValue={typed.message} rows={4} className="input" placeholder="Tell us about your shop" /></div>
      <FormError>{state.error}</FormError>
      <button disabled={pending} className="btn-rose w-full py-4 text-base">{pending ? "Sending…" : "Send inquiry"}</button>
    </form>
  );
}

// Static preview (GitHub Pages): no server, so the form opens an email instead.
function MailtoInquiryForm() {
  function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "");
    const body = [
      `Name: ${get("name")}`,
      `Shop / spa: ${get("business")}`,
      `Email: ${get("email")}`,
      `Phone: ${get("phone")}`,
      `Interested in: ${get("interest")}`,
      `Estimated quantity: ${get("quantity")}`,
      `Scents & sizes: ${get("scents")}`,
      "",
      get("message"),
    ].join("\n");
    window.location.href = `mailto:${store.supportEmail}?subject=${encodeURIComponent(`Wholesale inquiry: ${get("business")}`)}&body=${encodeURIComponent(body)}`;
  }
  return (
    <form onSubmit={send} className="space-y-4 rounded-3xl border border-ink/10 bg-white p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="name">Your name</label><input id="name" name="name" className="input" required autoComplete="name" /></div>
        <div><label className="label" htmlFor="business">Shop / spa name</label><input id="business" name="business" className="input" required autoComplete="organization" /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" required autoComplete="email" /></div>
        <div><label className="label" htmlFor="phone">Phone (optional)</label><input id="phone" name="phone" type="tel" className="input" autoComplete="tel" /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="interest">Interested in</label>
          <select id="interest" name="interest" className="input" defaultValue="Wholesale (our label)">
            <option>Wholesale (our label)</option>
            <option>Private label (your label)</option>
            <option>Not sure yet / both</option>
          </select>
        </div>
        <div><label className="label" htmlFor="quantity">Estimated quantity</label><input id="quantity" name="quantity" className="input" placeholder="e.g. 24 bars to start" required /></div>
      </div>
      <div><label className="label" htmlFor="scents">Scents &amp; sizes you&apos;re interested in</label><input id="scents" name="scents" className="input" placeholder="e.g. Lavender and Rose, 2 oz" /></div>
      <div><label className="label" htmlFor="message">Anything else?</label><textarea id="message" name="message" rows={4} className="input" placeholder="Tell us about your shop" /></div>
      <button className="btn-rose w-full py-4 text-base">Send inquiry by email</button>
      <p className="text-center text-xs text-muted">Opens your email app with the details filled in.</p>
    </form>
  );
}
