// Place of each room, for the saved games, and credits of the original game.
import { S0_HIGH, S0_LOW, S1 } from "../bass-opening/ids";
import { S3, S4 } from "./ids";
import { SKIES } from "./sky";

export type Place = "walkway" | "ledge" | "furnace" | "workshop" | "factory" | "industry" | "belle" | "park" | "under" | "linc";
const FACTORY: Record<string, Place> = { [S0_HIGH]: "walkway", [S0_LOW]: "walkway", [S1]: "ledge", [S3]: "furnace", [S4]: "workshop" };
const ZONES = new Map(SKIES.flatMap(({ block, scenes }) => scenes.map((scene) => [scene.id, block.id as Place] as const)));

export const placeOf = (sceneId: string): Place => FACTORY[sceneId] ?? ZONES.get(sceneId) ?? "factory";

interface CreditCall { call?: string; args?: { text?: number; line?: number } }
/** The complete credits, in the order of the script that runs them at the end of the game: role and names (or a loose line). */
export function originalCredits(texts: ReadonlyMap<string, string>): { role: string; names?: string }[] {
  const calls: { text: number; line: number }[] = [];
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    const { call, args } = value as CreditCall;
    if (call === "sky.credit" && args?.text) calls.push({ text: args.text, line: args.line ?? 0 });
    Object.values(value).forEach(visit);
  };
  const block = SKIES.find((sky) => sky.block.id === "under")!;
  visit(block.block);
  const list: { role: string; names?: string }[] = [];
  for (const { text, line } of calls) {
    const phrase = texts.get(`t.${text}`) ?? "";
    if (line === 0 || !list.length) list.push({ role: phrase }); else list.at(-1)!.names = phrase;
  }
  return list;
}
