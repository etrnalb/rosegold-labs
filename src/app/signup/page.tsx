import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/auth";
import { signup } from "../login/actions";

export const metadata: Metadata = { title: "Create account" };

export default async function Signup({ searchParams }: PageProps<"/signup">) {
  const { next } = await searchParams;
  if (await currentUser()) redirect("/account");
  return <AuthForm mode="signup" action={signup} next={typeof next === "string" ? next : "/account"} />;
}
