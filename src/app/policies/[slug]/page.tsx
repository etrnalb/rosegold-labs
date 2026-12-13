import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { policies, policyUpdated } from "@/lib/policies";

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const p = policies[(await params).slug];
  return p ? { title: p.title } : {};
}

export default async function Policy({ params }: PageProps<"/policies/[slug]">) {
  const p = policies[(await params).slug];
  if (!p) notFound();
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="font-display text-5xl">{p.title}</h1>
      <p className="mt-3 text-sm text-muted">Last updated {policyUpdated}</p>
      <div className="prose-policy mt-8 [&_a]:text-rose-deep [&_a]:underline">{p.body}</div>
    </article>
  );
}
