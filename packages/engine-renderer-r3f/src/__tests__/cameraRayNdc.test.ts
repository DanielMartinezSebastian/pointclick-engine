import { describe, expect, it } from "vitest";

import { eventToNdc } from "../scene/cameraRay";

describe("eventToNdc", () => {
  const size = { width: 533, height: 384 };

  // Canvas de 533x384 escalado x2,2 y desplazado 300 px a la izquierda: su caja visible.
  const rect = { left: -300, top: 0, width: 533 * 2.2, height: 384 * 2.2 };
  const point = { clientX: -300 + 533 * 2.2 * 0.75, clientY: 384 * 2.2 * 0.25, offsetX: 533, offsetY: 384 };

  it("un evento sintético (toque reenviado) usa la posición en pantalla dentro de la caja visible", () => {
    const [x, y] = eventToNdc({ ...point, isTrusted: false }, rect, size);
    expect(x).toBeCloseTo(0.5);
    expect(y).toBeCloseTo(0.5);
  });

  it("un evento del navegador usa offsetX/Y, como R3F", () => {
    expect(eventToNdc({ ...point, isTrusted: true }, rect, size)).toEqual([1, -1]);
  });

  it("sin clientX o sin caja, cae a offsetX/Y", () => {
    expect(eventToNdc({ offsetX: 533, offsetY: 0, isTrusted: false }, null, size)).toEqual([1, 1]);
    expect(eventToNdc({ clientX: 10, clientY: 10, offsetX: 0, offsetY: 384, isTrusted: false }, { left: 0, top: 0, width: 0, height: 0 }, size)).toEqual([-1, -1]);
  });
});
