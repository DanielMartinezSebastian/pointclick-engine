import { expect, it } from "vitest";
import { lightSlots } from "./lightSlots";
const torch = { id: "torch", intensity: 1, radius: 25 }, lamp = { id: "lamp", intensity: .85, radius: 6 }, bounce = { id: "bounce", intensity: .4, radius: 5 };
it("mantiene la identidad del farol al apagar la linterna y la del rebote al apagar el farol", () => {
  expect(lightSlots({ ...torch, intensity: 0 }, [lamp, bounce], "medium")).toEqual(["lamp", "bounce"]);
  expect(lightSlots(torch, [{ ...lamp, intensity: 0 }, bounce], "medium")).toEqual(["torch", "bounce"]);
});
it("aplica el límite antes de descartar apagadas, como el empaquetado nativo", () => {
  // Calidad baja: 8 plazas. La linterna apagada sigue ocupando la suya antes de descartarse.
  const lamps = Array.from({ length: 8 }, (_, i) => ({ ...lamp, id: `lamp${i}` })), seven = lamps.slice(0, 7).map((l) => l.id);
  expect(lightSlots({ ...torch, intensity: 0 }, lamps, "low")).toEqual(seven);
  expect(lightSlots(torch, lamps, "low")).toEqual(["torch", ...seven]);
});
it("no reutiliza huecos antiguos cuando todas las fuentes están apagadas", () => {
  expect(lightSlots({ ...torch, intensity: 0 }, [{ ...lamp, intensity: 0 }, { ...bounce, radius: 0 }], "high")).toEqual([]);
});
