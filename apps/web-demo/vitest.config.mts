import { configDefaults, defineConfig } from "vitest/config";

// Los generadores de `assets-src/` son herramientas de Node y se prueban con `node --test`
// (script `test:node`); Vitest no debe recogerlos como suites propias.
export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, "assets-src/**"],
  },
});
