"use client";

import { useEffect } from "react";
import { cart } from "@/lib/cart-store";

// Empties the saved cart itself, so it doesn't matter what else on the page has loaded yet.
export function ClearCart() {
  useEffect(() => cart.set(() => []), []);
  return null;
}
