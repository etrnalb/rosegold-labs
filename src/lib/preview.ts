// Static preview build for GitHub Pages (no server: no checkout, accounts, admin or forms).
// Enabled by NEXT_PUBLIC_PREVIEW=1 together with NEXT_PUBLIC_BASE_PATH (e.g. "/rosegold-labs").
export const isPreview = process.env.NEXT_PUBLIC_PREVIEW === "1";
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Prefix a /public path with the base path. next/link handles links; raw <img> tags need this.
export function asset(path: string | null | undefined) {
  if (!path) return path ?? "";
  return path.startsWith("/") && !path.startsWith("//") ? `${basePath}${path}` : path;
}
