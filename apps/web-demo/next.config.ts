import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.18.131", "192.168.0.105", "100.105.191.78"],
  turbopack: {
    root: path.join(__dirname, "../../"),
  },
};

export default nextConfig;
