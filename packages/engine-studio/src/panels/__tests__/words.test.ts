import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { LAYER_FIELDS } from "../../editor/layers";
import { TABLES } from "../../editor/tables";
import { BACKS } from "../drawing";
import { ORDERS } from "../../editor/story";
import { SECTIONS } from "../../editor/fields";
import { LAYERS, MOTIONS, PALETTE_NAMES, PATTERNS, SHEETS, STYLES } from "../../pixel/settings";
import { EN, inLanguage } from "../words";

/** Names that are the same in every language. */
const PROPER = /^(PICO-8|Debug|Asset|Sprites|\d+ px|\d+°|Bayer \d × \d|Sweetie-16|Commodore 64|EGA|Game Boy|CGA|Pastel)( · \d+)?$/;

it("every word of the windows is in English too", () => {
  const code = ["../Studio.tsx", "../DebugWindow.tsx", "../MenuBar.tsx", "../PerfWindow.tsx", "../controls.tsx", "../AssetWindow.tsx", "../GameWindows.tsx", "../TreeWindow.tsx", "../RoomLayer.tsx", "../ContextMenu.tsx", "../StoryWindow.tsx", "../AdventureWindows.tsx", "../EndingSection.tsx", "../PreviewPanel.tsx", "../HelpPanel.tsx", "../DrawTable.tsx", "../TableBar.tsx"].map((file) => readFileSync(new URL(file, import.meta.url), "utf8")).join("\n"), used = [...code.matchAll(/\bt\((?:[^"()]*\? *)?"([^"]+)"/g), ...code.matchAll(/\bt\([^"()]*\? *"[^"]+" : "([^"]+)"\)/g)].map(([, word]) => word!), names = [...TABLES.flatMap(({ name, about }) => [name, about]), ...BACKS.map(([, label]) => label), ...STYLES.map(({ name }) => name), ...Object.values(PALETTE_NAMES), ...Object.values(SHEETS), ...Object.values(LAYERS), ...Object.values(PATTERNS), ...Object.values(MOTIONS), ...SECTIONS.flatMap(({ label, fields }) => [label, ...fields.flatMap((field) => [field.label, ...(field.kind === "pick" ? Object.values(field.options) : [])])]), ...ORDERS.flatMap(({ label, fields }) => [label, ...fields.map((field) => field.label)]), ...Object.values(LAYER_FIELDS).flat().map(({ label }) => label)];
  expect(used.length).toBeGreaterThan(30); expect([...used, ...names.filter((name) => !PROPER.test(name))].filter((word) => !(word in EN))).toEqual([]);
});
it("speaks Spanish in Spanish, and English in any other language", () => { expect(inLanguage("es-MX")("Deshacer")).toBe("Deshacer"); expect(inLanguage("fr")("Deshacer")).toBe("Undo"); expect(inLanguage("en")("PICO-8")).toBe("PICO-8"); });
