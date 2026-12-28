import { describe, expect, it } from "vitest";

import { createPixelCamera, type PixelCamera } from "../viewport/pixelCamera";

// Un juego de 320x192 pintado a 1600x1152, en un móvil vertical.
const SPACE: [number, number] = [400, 800];
const mounted = () => {
  const camera = createPixelCamera({ grid: [320, 192] });
  camera.resize([1600, 1152], SPACE, 2);
  camera.update(0, { target: [160, 96], jump: true });
  return camera;
};
/** Punto del juego que se ve en (x, y) de la pantalla, según lo pintado. */
const under = (camera: PixelCamera, x: number, y: number) => {
  const { transform, scale, width, height } = camera.view()!;
  const [left, top] = transform.match(/-?[\d.]+(?=px)/g)!.map(Number);
  return [(x - (SPACE[0] - width) / 2 - left!) / (5 * scale), (y - (SPACE[1] - height) / 2 - top!) / (6 * scale)] as const;
};

it("al pellizcar, lo que hay entre los dedos no se mueve en ningún paso", () => {
  const camera = mounted();
  // Desde la primera toma: la cámara parte de lo que se ve.
  const [x0, y0] = under(camera, 220, 380);
  for (let i = 0; i < 60; i++) {
    camera.pinch({ scale: 1.012 + 0.01 * Math.sin(i), x: 220, y: 380, dx: 0, dy: 0 }, i * 16);
    camera.update(i * 16, { target: [20, 20] });
    const [x, y] = under(camera, 220, 380), { pixel } = camera.view()!;
    // Como mucho, el redondeo a un píxel de pantalla.
    expect(Math.abs(x - x0) * pixel[0]).toBeLessThanOrEqual(0.51);
    expect(Math.abs(y - y0) * pixel[1]).toBeLessThanOrEqual(0.51);
  }
  expect(camera.zoom).toBeGreaterThan(1.9);
});

it("los dos dedos pueden avisar por separado: el resultado es el mismo", () => {
  const [one, two] = [mounted(), mounted()];
  one.pinch({ scale: 1.21, x: 200, y: 400, dx: 0, dy: 0 }, 0);
  two.pinch({ scale: 1.1, x: 205, y: 400, dx: 5, dy: 0 }, 0);
  two.pinch({ scale: 1.1, x: 200, y: 400, dx: -5, dy: 0 }, 1);
  expect(two.view()!.scale).toBeCloseTo(one.view()!.scale, 6);
  // El centro fue y volvió: solo queda lo que el zoom lo separó entre medias.
  expect(Math.abs(two.view()!.x - one.view()!.x) * one.view()!.pixel[0]).toBeLessThan(1);
});

it("tras soltarla se queda quieta un rato; al seguir vuelve a la rejilla sin saltos", () => {
  const camera = mounted();
  camera.drag(33.3, 0, 1000);
  const held = camera.view()!.x;
  for (let now = 1000; now < 4000; now += 16) camera.update(now, { target: [190, 96] });
  expect(camera.view()!.x).toBe(held);
  let before = held;
  for (let now = 4000; now < 9000; now += 16) {
    camera.update(now, { target: [190, 96] });
    const { x } = camera.view()!;
    expect(Math.abs(x - before)).toBeLessThan(12);
    before = x;
  }
  expect(Number.isInteger(before)).toBe(true);
  expect(before).toBeGreaterThan(held + 10);
});

it("no se aleja más allá del fotograma entero ni se acerca sin límite, y desde el entero se puede volver a acercar", () => {
  const camera = mounted();
  camera.pinch({ scale: 0.01, x: 200, y: 400, dx: 0, dy: 0 }, 0);
  expect(camera.view()).toMatchObject({ x: 0, y: 0, columns: 320, rows: 192 });
  camera.setZoom(0);
  camera.pinch({ scale: 2, x: 200, y: 400, dx: 0, dy: 0 }, 1);
  expect(camera.view()!.columns).toBeCloseTo(160);
  camera.pinch({ scale: 100, x: 200, y: 400, dx: 0, dy: 0 }, 2);
  expect(camera.zoom).toBe(3);
});

it("sin medir el hueco no hay nada que pintar", () => {
  const camera = createPixelCamera({ grid: [320, 192] });
  camera.update(0, { target: [1, 1] });
  camera.drag(5, 5, 0);
  expect(camera.view()).toBeNull();
});

describe("la cámara en una conversación", () => {
  const JOE: [number, number] = [40, 100], ANA: [number, number] = [280, 100];
  /** Pasa \`ms\` con lo mismo y dice qué columna queda en el centro. */
  const film = () => {
    const camera = createPixelCamera({ grid: [320, 200], deadZone: 0 });
    camera.resize([1600, 1200], [400, 800]);
    let now = 1000;
    camera.update(now, { target: JOE, jump: true });
    return (ms: number, follow: Partial<Parameters<typeof camera.update>[1]> = {}) => {
      for (const end = now + ms; now < end;) camera.update((now += 16), { target: JOE, ...follow });
      const { x, columns } = camera.view()!;
      return Math.round(x + columns / 2);
    };
  };

  it("entre dos frases de la misma persona no se mueve; al acabar, vuelve", () => {
    const pass = film(), start = pass(500), talking = pass(2000, { speaker: ANA, conversation: true });
    expect(talking).toBeGreaterThan(start + 100);
    for (let i = 0; i < 40; i++) expect(pass(16, { conversation: true })).toBe(talking);
    expect(pass(1000, { speaker: ANA, conversation: true })).toBe(talking);
    expect(pass(2000, { conversation: false })).toBe(start);
  });

  it("si habla otro, va con él; si quien juega ha de elegir, espera", () => {
    const pass = film(), start = pass(500), ana = pass(2000, { speaker: ANA, conversation: true });
    expect(pass(9000, { conversation: "waiting" })).toBe(ana);
    expect(pass(2000, { speaker: JOE, conversation: true })).toBe(start);
  });

  it("una escena que sigue sin que nadie hable, o en la que el protagonista echa a andar, la suelta", () => {
    const pass = film(), start = pass(500);
    pass(2000, { speaker: ANA, conversation: true });
    expect(pass(6000, { conversation: true })).toBe(start);
    pass(2000, { speaker: ANA, conversation: true });
    expect(pass(1500, { target: [60, 100], conversation: true })).toBeLessThan(120);
  });
});
