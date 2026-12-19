import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { policies, policyUpdated } from "@/lib/policies";
import { pageMeta } from "@/lib/seo";
import { store } from "@/lib/config";

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = policies[slug];
  return p ? pageMeta({ title: p.title, description: `Read the ${store.name} ${p.title.toLowerCase()}.`, path: `/policies/${slug}` }) : {};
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
