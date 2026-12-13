import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

// Placeholder catalog. Edit names, copy, prices and stock in /admin.
const products = [
  { slug: "rose-clay-honey", name: "Rose Clay & Honey", color: "#e7a9a1", notes: "rose, raw honey, pink clay",
    tagline: "Our signature bar. Soft, floral, a little sweet.",
    description: "Australian pink clay gently draws out the day while raw honey keeps skin soft. A soft rose finish that lingers on your skin, not in the room." },
  { slug: "lavender-oat", name: "Lavender Oat", color: "#b9a6d3", notes: "lavender, colloidal oat, chamomile",
    tagline: "The wind-down bar.",
    description: "French lavender and colloidal oatmeal for a calm, creamy lather. Gentle enough for sensitive skin and a nightly shower ritual." },
  { slug: "charcoal-mint", name: "Charcoal Mint", color: "#4a4a4f", notes: "activated charcoal, peppermint, tea tree",
    tagline: "Deep clean with a cold-shower tingle.",
    description: "Activated bamboo charcoal and a hit of peppermint and tea tree. Built for post-gym showers and oily skin." },
  { slug: "citrus-grove", name: "Citrus Grove", color: "#f2b35b", notes: "sweet orange, lemon, bergamot",
    tagline: "Bright as a morning alarm, but nicer.",
    description: "Cold-pressed sweet orange, lemon and bergamot essential oils in a shea butter base. Wakes you up without stripping skin." },
  { slug: "coconut-milk", name: "Coconut Milk", color: "#f3ebe0", notes: "coconut milk, vanilla bean, shea",
    tagline: "Creamy, rich and barely scented.",
    description: "Full-fat coconut milk and shea butter make an ultra-creamy lather with just a whisper of vanilla." },
  { slug: "eucalyptus-spearmint", name: "Eucalyptus Spearmint", color: "#8fc1a9", notes: "eucalyptus, spearmint, sea kelp",
    tagline: "Spa-day steam, every day.",
    description: "Eucalyptus and spearmint open things up while sea kelp adds minerals. Hang a bar near the shower head and breathe." },
  { slug: "sandalwood-amber", name: "Sandalwood Amber", color: "#a8724f", notes: "sandalwood, amber, cedar",
    tagline: "Warm, woody, quietly confident.",
    description: "Sandalwood, amber and cedarwood over a cocoa butter base. A grounding scent that wears well on everyone." },
  { slug: "oatmeal-vanilla", name: "Oatmeal Vanilla", color: "#e6cfa7", notes: "oatmeal, vanilla, brown sugar",
    tagline: "Smells like a bakery, cleans like a pro.",
    description: "Ground oats for gentle exfoliation, warm vanilla and a touch of brown sugar. A cozy favorite for dry winter skin." },
  { slug: "sea-salt-sage", name: "Sea Salt & Sage", color: "#a9bfc4", notes: "sea salt, sage, driftwood",
    tagline: "Coastal air in bar form.",
    description: "Mineral-rich sea salt and clary sage with a hint of driftwood. Fresh, clean and a little salty." },
  { slug: "pink-grapefruit", name: "Pink Grapefruit", color: "#f08f7f", notes: "pink grapefruit, mandarin, mint",
    tagline: "Juicy, zesty and impossible to be grumpy around.",
    description: "Pink grapefruit and mandarin brightened with a sprig of mint. Pairs perfectly with your morning coffee." },
];

async function main() {
  for (const [i, p] of products.entries()) {
    await db.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: { ...p, priceCents: 900, stock: 40, sortOrder: i },
    });
  }
  console.log(`Seeded ${products.length} products.`);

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
