import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { login } from "./actions";

export const metadata: Metadata = pageMeta({ title: "Log in", noindex: true });

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { next, reset } = await searchParams;
  if (await currentUser()) redirect(safeNext(next));
  return <AuthForm mode="login" action={login} next={safeNext(next)} notice={reset ? "Your password is changed. Log in with the new one." : undefined} />;
}
