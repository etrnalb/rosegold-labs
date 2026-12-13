import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

// Real Rose Gold Labs line (from the brand's price sign, order form and labels).
// Retail: 2 oz $15, 4 oz $22, lip balm $5. Stock counts are placeholders; set real ones in /admin.
// Ingredient list comes from the Lavender 2 oz label. Confirm per scent with the owner.
// Copy rules (see consultation brief): cosmetic claims only (moisturize/soften), never
// "heals"/"remedy"/"treats"; no "organic" claims until certified ingredients are confirmed.
const BASE = "Shea butter, beeswax, jojoba oil, vitamin E oil, coconut oil, almond oil";

const bars = [
  {
    slug: "rose", name: "Rose", color: "#e9a3b4", imageUrl: "/images/rose-2.webp", notes: "rose",
    tagline: "Our namesake. Soft, romantic and deeply moisturizing.",
    description: "A solid lotion bar scented with rose. Warm it between your palms and smooth it over hands, cuticles, elbows and feet to moisturize and soften dry skin. No pump bottle and nothing to leak in your purse.",
    ingredients: `${BASE}, essential oils`,
  },
  {
    slug: "lavender", name: "Lavender", color: "#b9a6d3", imageUrl: "/images/lavender.webp", notes: "lavender",
    tagline: "Relaxing lavender for hands, feet and nightly rituals.",
    description: "Our body bar with a relaxing lavender scent. Warm in hands and apply lavishly to hands and feet. A favorite before bed and after long days.",
    ingredients: `${BASE}, essential oils, mica powder, alkanet root powder`,
  },
  {
    slug: "orange-vanilla", name: "Orange + Vanilla", color: "#f2b35b", imageUrl: "/images/orange-vanilla.webp", notes: "sweet orange, vanilla",
    tagline: "Bright citrus wrapped in warm vanilla.",
    description: "Sweet orange and creamy vanilla in a solid lotion bar that melts on contact. Cheerful, cozy, and made for dry winter hands.",
    ingredients: `${BASE}, essential oils`,
  },
  {
    slug: "plumeria", name: "Plumeria", color: "#f4c27a", imageUrl: null, notes: "plumeria, tropical floral",
    tagline: "A little vacation for your skin.",
    description: "Tropical plumeria in a rich, solid lotion bar. Smooth it on after showers, or whenever your skin feels dry.",
    ingredients: `${BASE}, essential oils`,
  },
  {
    slug: "spa-day", name: "Spa-Day", color: "#9fc7b5", imageUrl: null, notes: "fresh, spa-inspired blend",
    tagline: "A spa day, in a tin.",
    description: "Our spa blend, first made for a Texas day spa. A fresh, relaxing scent in a rich bar that moisturizes hands, feet and cuticles.",
    ingredients: `${BASE}, essential oils`,
  },
  {
    slug: "bare", name: "Bare (fragrance-free)", color: "#efe3cf", imageUrl: "/images/shea-almond.webp", notes: "unscented",
    tagline: "No added scent. Just butters and oils.",
    description: "The same rich, moisturizing bar with no essential oils or fragrance added, for anyone who prefers their lotion unscented.",
    ingredients: BASE,
  },
];

async function main() {
  for (const [i, b] of bars.entries()) {
    const existing = await db.product.findUnique({ where: { slug: b.slug } });
    if (existing) continue;
    await db.product.create({
      data: {
        ...b,
        category: "lotion-bar",
        sortOrder: i,
        variants: {
          create: [
            { label: "2 oz", priceCents: 1500, stock: 20, bundleEligible: true, sortOrder: 0 },
            { label: "4 oz", priceCents: 2200, stock: 12, sortOrder: 1 },
          ],
        },
      },
    });
  }
  if (!(await db.product.findUnique({ where: { slug: "lip-balm" } }))) {
    await db.product.create({
      data: {
        slug: "lip-balm", name: "Nourishing Lip Balm", category: "lip-balm", color: "#f3b7c3",
        imageUrl: "/images/shea-almond-2.webp", notes: "",
        tagline: "Nourishing lip balm in our signature tin.",
        description: "Made in the same small batches as our lotion bars, for soft, moisturized lips. Small enough for every pocket, purse and car console.",
        ingredients: "",
        sortOrder: 100,
        variants: { create: [{ label: "Tin", priceCents: 500, stock: 30, sortOrder: 0 }] },
      },
    });
  }
  console.log("Seeded Rose Gold Labs catalog.");

  const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 10) throw new Error("ADMIN_PASSWORD must be at least 10 characters.");
    await db.user.upsert({
      where: { email },
      update: { isAdmin: true },
      create: { email, name: "Admin", isAdmin: true, passwordHash: await bcrypt.hash(password, 12) },
    });
    console.log(`Admin account ready: ${email}`);
  } else {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set; skipped admin account.");
  }
}

main().finally(() => db.$disconnect());
