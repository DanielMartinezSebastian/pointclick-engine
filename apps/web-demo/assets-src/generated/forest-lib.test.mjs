// node --test assets-src/generated/forest-lib.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { keyAlpha, despill, magentaness, glows, moonGlow, groundDepth, mainCutY, grade, components } from "./forest-lib.mjs";

test("el magenta puro se recorta y lo demas se queda", () => {
  assert.equal(keyAlpha(1, 0, 1), 0);
  assert.equal(keyAlpha(0.99, 0.01, 0.98), 0);
  assert.equal(keyAlpha(0.4, 0.3, 0.15), 1); // corteza
  assert.equal(keyAlpha(0.2, 0.5, 0.2), 1); // hoja
  assert.equal(keyAlpha(0.43, 0.47, 0.58), 1); // piedra azul
});
test("el flequillo violeta se limpia sin tocar el verde", () => {
  const [r, g, b] = despill(0.6, 0.2, 0.6);
  assert.ok(magentaness(r, g, b) < 0.05);
  assert.deepEqual(despill(0.2, 0.5, 0.2), [0.2, 0.5, 0.2]);
});
test("las ventanas ambar brillan y la corteza no", () => {
  assert.ok(glows(0.95, 0.7, 0.2) > 0.9);
  assert.equal(glows(0.4, 0.28, 0.15), 0);
  assert.equal(glows(0.2, 0.5, 0.2), 0);
  assert.ok(moonGlow(0.93, 0.93, 0.9) > 0.9);
  assert.equal(moonGlow(0.9, 0.7, 0.2), 0);
});
test("la rampa del suelo va de 1 arriba a 0 abajo", () => {
  assert.equal(groundDepth(100, 100, 300), 1);
  assert.equal(groundDepth(300, 100, 300), 0);
  const mid = groundDepth(200, 100, 300);
  assert.ok(mid > 0.45 && mid < 0.55);
  assert.equal(groundDepth(50, 100, 300), 1);
});
test("el corte del suelo jugable deja salir el poste y el santuario", () => {
  assert.ok(mainCutY(0.1) < 0.5);
  assert.ok(mainCutY(0.757) < 0.42);
  assert.ok(mainCutY(0.4) > 0.5 && mainCutY(0.4) < 0.56);
});
test("la version oscura oscurece y enfria", () => {
  const [r, g, b] = grade(0.5, 0.5, 0.5);
  assert.ok(r < 0.15 && b > r);
});
test("componentes conexas", () => {
  const m = new Uint8Array([1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0]);
  const { list } = components(m, 4, 3);
  assert.equal(list.length, 2);
});
