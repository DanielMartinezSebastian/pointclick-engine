import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Art originals and trials: they do not go in the repository.
    "assets-src/generated/raw/**",
    // Decoders that come with Three.js, as they are.
    "public/assets/lab/decoders/**",
  ]),
]);

export default eslintConfig;
