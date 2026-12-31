import { pointclickStudio } from "@pointclick-engine/engine-studio/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `base: "./"`: the build works in any folder of a web host (itch.io, GitHub Pages…). `pointclickStudio` lets the editor save in this folder while you develop.
export default defineConfig({ plugins: [react(), pointclickStudio()], base: "./" });
