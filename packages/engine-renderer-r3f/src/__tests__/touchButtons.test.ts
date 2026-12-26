import { describe, expect, it } from "vitest";

import { isSecondaryNow, touchGestureButton, TOUCH_BUTTONS_DEFAULTS } from "../adapters/touchButtons";
import { clampPixelWindow, pixelWindowLayout, pixelWindowOffset, pixelWindowZoom } from "../viewport/pixelWindow";

const tap = { heldMs: 120, movedPx: 2, fingers: 1, latched: false };

describe("pixelWindowZoom", () => {
  const frame: [number, number] = [1600, 1152];
  it("1 cubre, más acerca y menos aleja hasta ver el fotograma entero", () => {
    expect(pixelWindowZoom(frame, [400, 800], 1)).toEqual(pixelWindowLayout(frame, [400, 800], 1));
    const near = pixelWindowZoom(frame, [400, 800], 2);
    expect(near.viewHeight).toBeCloseTo(576);
    expect(pixelWindowZoom(frame, [400, 800], 0.01)).toEqual(pixelWindowLayout(frame, [400, 800], 0));
    expect(pixelWindowZoom(frame, [0, 0], 1).scale).toBe(0);
  });
});

describe("touchButtons", () => {
  it("un toque corto es el botón izquierdo", () => {
    expect(touchGestureButton(tap)).toBe(0);
    expect(isSecondaryNow(tap)).toBe(false);
  });
  it("la pulsación larga y el segundo dedo son el derecho", () => {
    expect(isSecondaryNow({ ...tap, heldMs: TOUCH_BUTTONS_DEFAULTS.longPressMs })).toBe(true);
    expect(touchGestureButton({ ...tap, fingers: 2 })).toBe(2);
    expect(touchGestureButton({ ...tap, fingers: 2 }, { ...TOUCH_BUTTONS_DEFAULTS, twoFingerSecondary: false })).toBe(0);
  });
  it("con el derecho fijado, el toque corto es el derecho", () => {
    expect(touchGestureButton({ ...tap, latched: true })).toBe(2);
  });
  it("si el dedo se desplaza no hay clic, aunque sea largo", () => {
    expect(touchGestureButton({ ...tap, movedPx: 40 })).toBeNull();
    expect(isSecondaryNow({ ...tap, movedPx: 40, heldMs: 2000 })).toBe(false);
  });
});

describe("pixelWindow", () => {
  it("zoom 0 encaja el fotograma entero con escala uniforme", () => {
    const l = pixelWindowLayout([320, 200], [390, 600], 0);
    expect(l.scale).toBeCloseTo(390 / 320);
    expect([l.viewWidth, l.viewHeight]).toEqual([320, 200]);
  });
  it("zoom 1 cubre el hueco: en vertical llena el alto y recorta a los lados", () => {
    const l = pixelWindowLayout([320, 200], [390, 600], 1);
    expect(l.scale).toBeCloseTo(3);
    expect(l.viewWidth).toBeCloseTo(130);
    expect(l.viewHeight).toBeCloseTo(200);
  });
  it("en apaisado ancho llena el ancho y recorta arriba y abajo", () => {
    const l = pixelWindowLayout([320, 200], [800, 360], 1);
    expect(l.scale).toBeCloseTo(2.5);
    expect(l.viewWidth).toBeCloseTo(320);
    expect(l.viewHeight).toBeCloseTo(144);
  });
  it("sin hueco medido no hay ventana (nada de NaN)", () => {
    expect(pixelWindowLayout([320, 200], [0, 0], 1)).toEqual({ scale: 0, viewWidth: 0, viewHeight: 0 });
  });
  it("el arrastre no saca la ventana del fotograma", () => {
    expect(clampPixelWindow(-20, 100, 320)).toBe(0);
    expect(clampPixelWindow(400, 100, 320)).toBe(220);
  });
  it("la ventana sigue al objetivo y se pega a los bordes", () => {
    expect(pixelWindowOffset(160, 100, 320, 0)).toBe(110);
    expect(pixelWindowOffset(10, 100, 320, 110)).toBe(0);
    expect(pixelWindowOffset(315, 100, 320, 0)).toBe(220);
    // Dentro de la zona muerta no se mueve.
    expect(pixelWindowOffset(170, 100, 320, 110, 20)).toBe(110);
    expect(pixelWindowOffset(190, 100, 320, 110, 20)).toBe(120);
  });
});
