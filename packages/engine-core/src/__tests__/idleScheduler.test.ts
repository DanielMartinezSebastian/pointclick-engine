import { expect, test } from "vitest";
import { createIdleScheduler } from "../game/logic/idleScheduler";

test("pausa en milisegundos y duración de un solo pase", () => {
  const idle = createIdleScheduler([{ weight: 1, durationMs: 200 }], [100, 300], () => 0.5);
  expect(idle.advance(199)).toBeNull();
  expect(idle.advance(1)).toBe(0);
  expect(idle.advance(199)).toBe(0);
  expect(idle.advance(1)).toBeNull();
  expect(idle.advance(199)).toBeNull();
  expect(idle.advance(1)).toBe(0);
});
test.each([[0, 0], [0.74, 0], [0.75, 2], [0.99, 2]])("selección ponderada %s", (random, selected) => {
  const idle = createIdleScheduler([{ weight: 3, durationMs: 10 }, { weight: 0, durationMs: 10 }, { weight: 1, durationMs: 10 }], [0, 0], () => random);
  expect(idle.advance(0)).toBe(selected);
});
test("hablar, andar o actuar interrumpen y reinician la pausa", () => {
  const idle = createIdleScheduler([{ weight: 1, durationMs: 200 }], [100, 100], () => 0);
  expect(idle.advance(100)).toBe(0);
  expect(idle.advance(50, false)).toBeNull();
  expect(idle.advance(99)).toBeNull();
  expect(idle.advance(1)).toBe(0);
});
test("sin variantes o pesos positivos no reproduce nada", () => {
  expect(createIdleScheduler([], [0, 0]).advance(1000)).toBeNull();
  expect(createIdleScheduler([{ weight: 0, durationMs: 10 }], [0, 0]).advance(1000)).toBeNull();
});
test("rechaza configuración inválida", () => {
  expect(() => createIdleScheduler([], [20, 10])).toThrow();
  expect(() => createIdleScheduler([{ weight: -1, durationMs: 10 }], [0, 0])).toThrow();
});
