"use server";

import { redirect } from "next/navigation";
import { resetPassword } from "@/lib/password-reset";
import { passwordSchema } from "@/lib/passwords";
import { allowRequest, TOO_MANY } from "@/lib/rate-limit";

export type ResetState = { error?: string };

export async function setNewPassword(_: ResetState, form: FormData): Promise<ResetState> {
  if (!(await allowRequest("auth"))) return { error: TOO_MANY };
  const password = passwordSchema.safeParse(form.get("password"));
  if (!password.success) return { error: password.error.issues[0].message };
  if (!(await resetPassword(String(form.get("token") ?? ""), password.data))) {
    return { error: "This link has expired or was already used. Ask for a new one." };
  }
  redirect("/login?reset=1");
}
