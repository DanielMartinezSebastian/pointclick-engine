import { expect, it } from "vitest";
import { debugLink, parseDebug, reportText } from "./debugReport";

it("la dirección dice la sala y, si se quiere, el sitio", () => {
  expect(parseDebug("")).toBeNull();
  expect(parseDebug("18")).toEqual({ room: "18" });
  expect(parseDebug("s0-high, 150,136")).toEqual({ room: "s0-high", at: [150, 136] });
  expect(parseDebug("18,150")).toEqual({ room: "18" });
});

it("el enlace del informe vuelve al mismo sitio", () => {
  const link = debugLink("https://demo.test/demos/bass?debug=3&x=1", { room: "18", x: 150, y: 136 });
  expect(link).toBe("https://demo.test/demos/bass?debug=18,150,136");
  expect(parseDebug(new URL(link).searchParams.get("debug")!)).toEqual({ room: "18", at: [150, 136] });
});

it("la partida solo va si se pide", () => {
  const base = { game: "BASS", label: "18 · Zona industrial", spot: { room: "18", x: 1, y: 2 }, link: "x", brief: { idioma: "es" } };
  expect(reportText(base)).toBe("BASS · sala 18 · Zona industrial · en 1, 2\nx\nidioma: es");
  expect(reportText({ ...base, save: { a: 1 } })).toContain('partida: {"a":1}');
});
