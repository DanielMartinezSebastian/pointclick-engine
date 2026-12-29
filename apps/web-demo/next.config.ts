import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.18.131", "192.168.0.105", "100.105.191.78"],
  // The packs carry their content in their name: the browser can keep them without asking again.
  headers: async () => [{ source: "/assets/packs/:game/:file([0-9a-f]+\\.bin)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }],
  // The routes and pages that read the disk do so at build time or only in development: without this, their published functions would carry every
  // image (Vercel allows 250 MB).
  outputFileTracingExcludes: { "/**": ["./public/**/*", "./assets-src/**/*"] },
  turbopack: {
    root: path.join(__dirname, "../../"),
  },
};

export default nextConfig;
