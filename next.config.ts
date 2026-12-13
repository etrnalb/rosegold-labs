import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
