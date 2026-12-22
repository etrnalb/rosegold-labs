import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { signup } from "../login/actions";

export const metadata: Metadata = pageMeta({ title: "Create account", noindex: true });

export default async function Signup({ searchParams }: PageProps<"/signup">) {
  const { next } = await searchParams;
  if (await currentUser()) redirect(safeNext(next));
  return <AuthForm mode="signup" action={signup} next={safeNext(next)} />;
}
