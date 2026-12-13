import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/auth";
import { login } from "./actions";

export const metadata: Metadata = { title: "Log in" };

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  if (await currentUser()) redirect("/account");
  return <AuthForm mode="login" action={login} next={typeof next === "string" ? next : "/account"} />;
}
