import type { Metadata } from "next";
import Link from "next/link";
import { store } from "@/lib/config";
import { emailReady } from "@/lib/email";
import { pageMeta } from "@/lib/seo";
import { ForgotForm } from "./form";

export const metadata: Metadata = pageMeta({ title: "Forgot password", noindex: true });

export default function ForgotPassword() {
  return (
    <section className="mx-auto max-w-md px-4 py-20 sm:px-6">
      <h1 className="font-display text-4xl">Forgot your password?</h1>
      {emailReady() ? (
        <>
          <p className="mt-2 text-muted">Enter the email you signed up with and we&apos;ll send you a link to choose a new one.</p>
          <ForgotForm />
        </>
      ) : (
        <p className="mt-4 text-muted">
          Email us at <a href={`mailto:${store.supportEmail}?subject=${encodeURIComponent("Password reset")}`} className="text-rose-deep underline">{store.supportEmail}</a>{" "}
          from the address you signed up with and we&apos;ll help you get back in.
        </p>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-rose-deep underline">Back to log in</Link>
      </p>
    </section>
  );
}
