import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static GitHub Pages preview is served from /<repo>; see scripts/build-preview.sh.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // Lets phones on the local network load dev assets (http://<this-computer-ip>:3000).
  allowedDevOrigins: ["192.168.1.*"],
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
