import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `base: "./"`: the build works in any folder of a web host (itch.io, GitHub Pages…).
export default defineConfig({ plugins: [react()], base: "./" });
