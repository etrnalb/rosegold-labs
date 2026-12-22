import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The tests build into their own folder, so they never touch a running dev server's.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Static GitHub Pages preview is served from /<repo>; see scripts/build-preview.sh.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // Lets phones on the local network load dev assets (http://<this-computer-ip>:3000).
  allowedDevOrigins: ["192.168.1.*"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          // No script-src yet (Next's inline scripts would need nonces); this blocks framing, plugins,
          // <base> hijacking and form posts anywhere but here and Stripe's hosted checkout/portal.
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
