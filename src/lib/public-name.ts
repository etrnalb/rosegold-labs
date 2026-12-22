/** How a reviewer is named in public: "Jane Q. Doe" becomes "Jane D.", and an email address never shows. */
export function publicName(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!words.length || words.some((w) => w.includes("@"))) return "Customer";
  const last = words.length > 1 ? [...words[words.length - 1]][0] : null;
  return last ? `${words[0]} ${last.toUpperCase()}.` : words[0];
}
