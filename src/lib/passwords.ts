import { z } from "zod";

// bcrypt reads only the first 72 bytes, so anything longer would be cut without telling anyone.
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((p) => new TextEncoder().encode(p).length <= 72, "Password is too long. Use 72 characters or fewer.");
