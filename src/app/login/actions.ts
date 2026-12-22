"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { passwordSchema } from "@/lib/passwords";
import { allowRequest, TOO_MANY } from "@/lib/rate-limit";
import { safeNext } from "@/lib/safe-next";

// `typed` puts what was typed back in the form after a mistake (never the password).
type State = { error?: string; typed?: { name?: string; email?: string } };

let dummy: Promise<string> | null = null;
const dummyHash = () => (dummy ??= hashPassword("not-a-real-password"));

const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.email("Enter a valid email").transform((e) => e.toLowerCase().trim()),
  password: passwordSchema,
});

export async function signup(_: State, form: FormData): Promise<State> {
  const typed = { name: String(form.get("name") ?? ""), email: String(form.get("email") ?? "") };
  if (!(await allowRequest("auth"))) return { error: TOO_MANY, typed };
  const parsed = signupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message, typed };
  const { name, email, password } = parsed.data;
  if (await db.user.findUnique({ where: { email } })) return { error: "An account with that email already exists. Log in instead.", typed };
  const user = await db.user.create({ data: { name, email, passwordHash: await hashPassword(password) } });
  await createSession(user);
  redirect(safeNext(form.get("next")));
}

export async function login(_: State, form: FormData): Promise<State> {
  const typed = { email: String(form.get("email") ?? "") };
  if (!(await allowRequest("auth"))) return { error: TOO_MANY, typed };
  const password = String(form.get("password") ?? "");
  const user = await db.user.findUnique({ where: { email: typed.email.toLowerCase().trim() } });
  // Compare against a dummy hash when the user doesn't exist to keep timing similar.
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !ok) return { error: "That email and password don't match.", typed };
  await createSession(user);
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
