"use server";

import { z } from "zod";
import { sendResetLink } from "@/lib/password-reset";
import { allowRequest, TOO_MANY } from "@/lib/rate-limit";

export type ForgotState = { sentTo?: string; error?: string; typed?: string };

export async function requestReset(_: ForgotState, form: FormData): Promise<ForgotState> {
  const typed = String(form.get("email") ?? "").trim();
  if (!(await allowRequest("auth"))) return { error: TOO_MANY, typed };
  if (!z.email().safeParse(typed).success) return { error: "Enter a valid email", typed };
  await sendResetLink(typed.toLowerCase());
  // The same answer whether or not there is an account, so this can't be used to find out who has one.
  return { sentTo: typed };
}
