import type { Metadata } from "next";
import Link from "next/link";
import { linkWorks } from "@/lib/password-reset";
import { pageMeta } from "@/lib/seo";
import { ResetForm } from "./form";

// The address of this page holds the reset code, so it's never passed on to other sites.
export const metadata: Metadata = { ...pageMeta({ title: "Choose a new password", noindex: true }), referrer: "no-referrer" };

export default async function ResetPassword({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  const works = typeof token === "string" && (await linkWorks(token));
  return (
    <section className="mx-auto max-w-md px-4 py-20 sm:px-6">
      <h1 className="font-display text-4xl">{works ? "Choose a new password" : "This link doesn't work anymore"}</h1>
      {works ? (
        <>
          <p className="mt-2 text-muted">You&apos;ll be logged out everywhere and can log in with the new one.</p>
          <ResetForm token={token} />
        </>
      ) : (
        <>
          <p className="mt-2 text-muted">Reset links work once and stop working after an hour.</p>
          <Link href="/forgot-password" className="btn-primary mt-8">Get a new link</Link>
        </>
      )}
    </section>
  );
}
