import { z } from "zod";
import { store } from "./config";

export const cartLineSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("item"),
    key: z.string(),
    variantId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(store.maxItemQuantity),
  }),
  z.object({
    type: z.literal("bundle"),
    key: z.string(),
    picks: z.array(z.number().int().positive()).length(store.bundle.size), // variant ids
    quantity: z.number().int().min(1).max(store.maxSetQuantity),
  }),
]);

export const cartSchema = z.array(cartLineSchema).min(1).max(50);

export type CartLine = z.infer<typeof cartLineSchema>;
