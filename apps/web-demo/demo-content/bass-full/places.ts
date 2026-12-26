// Lugar de cada sala, para las partidas guardadas, y créditos del juego original.
import { S0_HIGH, S0_LOW, S1 } from "../bass-opening/ids";
import { S3, S4 } from "./ids";
import { SKIES } from "./sky";

const FACTORY: Record<string, string> = { [S0_HIGH]: "Pasarela", [S0_LOW]: "Pasarela", [S1]: "Cornisa", [S3]: "Horno", [S4]: "Taller" };
const LEVELS: Record<string, string> = { industry: "Zona industrial", belle: "Belle Vue", park: "Hyde Park", under: "Subterráneo", linc: "Espacio de LINC" };
const ZONES = new Map(SKIES.flatMap(({ block, scenes }) => scenes.map((scene) => [scene.id, LEVELS[block.id] ?? ""] as const)));

export const placeOf = (sceneId: string) => FACTORY[sceneId] ?? ZONES.get(sceneId) ?? "Fábrica";

interface CreditCall { call?: string; args?: { text?: number; line?: number } }
/** Los créditos completos, en el orden del guion que los pasa al final del juego: cargo y nombres (o una línea suelta). */
export const ORIGINAL_CREDITS: { role: string; names?: string }[] = (() => {
  const calls: { text: number; line: number }[] = [];
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    const { call, args } = value as CreditCall;
    if (call === "sky.credit" && args?.text) calls.push({ text: args.text, line: args.line ?? 0 });
    Object.values(value).forEach(visit);
  };
  const block = SKIES.find((sky) => sky.block.id === "under")!;
  visit(block.block);
  const texts = new Map(SKIES.flatMap((sky) => sky.rules).map((rule) => [rule.key, rule.phrases[0] ?? ""]));
  const list: { role: string; names?: string }[] = [];
  for (const { text, line } of calls) {
    const phrase = texts.get(`t.${text}`) ?? "";
    if (line === 0 || !list.length) list.push({ role: phrase }); else list.at(-1)!.names = phrase;
  }
  return list;
})();
