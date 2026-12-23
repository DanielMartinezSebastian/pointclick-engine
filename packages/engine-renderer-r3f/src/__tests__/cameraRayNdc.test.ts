import { describe, expect, it } from "vitest";

import { eventToNdc } from "../scene/cameraRay";

describe("eventToNdc", () => {
  const size = { width: 533, height: 384 };

  it("usa la posición en pantalla dentro de la caja visible (escalada y desplazada por CSS)", () => {
    // Canvas de 533x384 escalado x2,2 y desplazado 300 px a la izquierda: su caja visible.
    const rect = { left: -300, top: 0, width: 533 * 2.2, height: 384 * 2.2 };
    const [x, y] = eventToNdc({ clientX: -300 + 533 * 2.2 * 0.75, clientY: 384 * 2.2 * 0.25, offsetX: 1, offsetY: 1 }, rect, size);
    expect(x).toBeCloseTo(0.5);
    expect(y).toBeCloseTo(0.5);
  });

  it("sin clientX o sin caja, cae a offsetX/Y", () => {
    expect(eventToNdc({ offsetX: 533, offsetY: 0 }, null, size)).toEqual([1, 1]);
    expect(eventToNdc({ clientX: 10, clientY: 10, offsetX: 0, offsetY: 384 }, { left: 0, top: 0, width: 0, height: 0 }, size)).toEqual([-1, -1]);
  });
});
