import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PALETTE_NAMES, SHEETS, STYLES } from "../../pixel/settings";
import { EN, inLanguage } from "../words";

/** Names that are the same in every language. */
const PROPER = /^(PICO-8|Debug|Sweetie-16|Commodore 64|EGA|Game Boy|CGA|Pastel)( · \d+)?$/;

it("every word of the windows is in English too", () => {
  const code = ["../Studio.tsx", "../DebugWindow.tsx", "../MenuBar.tsx", "../PerfWindow.tsx"].map((file) => readFileSync(new URL(file, import.meta.url), "utf8")).join("\n"), used = [...code.matchAll(/\bt\("([^"]+)"\)/g)].map(([, word]) => word!), names = [...STYLES.map(({ name }) => name), ...Object.values(PALETTE_NAMES), ...Object.values(SHEETS)];
  expect(used.length).toBeGreaterThan(30); expect([...used, ...names.filter((name) => !PROPER.test(name))].filter((word) => !(word in EN))).toEqual([]);
});
it("speaks Spanish in Spanish, and English in any other language", () => { expect(inLanguage("es-MX")("Deshacer")).toBe("Deshacer"); expect(inLanguage("fr")("Deshacer")).toBe("Undo"); expect(inLanguage("en")("PICO-8")).toBe("PICO-8"); });
