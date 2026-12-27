// Partidas: una automática, que se guarda sola, y seis ranuras. Cada una es la lista de lo que ha cambiado en el juego.
import type { SaveSlot } from "@pointclick-engine/engine-core";
import { webStorage } from "@pointclick-engine/engine-renderer-r3f";
import type { Saved } from "../../../demo-content/queen/director";

export interface Game { version: 1; saved: Saved; name: string; place: string; savedAt: number; playedMs: number }
const KEY = "pointclick-queen:v1:", AUTO = `${KEY}auto`, SLOTS = 6;
const keyOf = (index: number) => `${KEY}slot-${index}`;
function parse(text: string | null): Game | "corrupt" | "incompatible" | null {
  if (!text) return null;
  try {
    const game = JSON.parse(text) as Game;
    return game.version !== 1 ? "incompatible" : Array.isArray(game.saved) && game.saved.some(([key]) => key === "q.room") ? game : "corrupt";
  } catch { return "corrupt"; }
}
const read = (key: string) => { try { return parse(webStorage.getItem(key)); } catch { return null; } };
const write = (key: string, game: Game): boolean => { try { webStorage.setItem(key, JSON.stringify(game)); return true; } catch { return false; } };
const usable = (game: ReturnType<typeof read>) => (game && typeof game === "object" ? game : null);

export const autosave = { load: () => usable(read(AUTO)), save: (game: Game) => write(AUTO, game) };
export const slots = {
  load: (index: number) => usable(read(keyOf(index))),
  save: (index: number, game: Game) => write(keyOf(index), game),
  list: (): SaveSlot[] => Array.from({ length: SLOTS }, (_, index) => {
    const game = read(keyOf(index));
    if (!game) return { index, status: "empty" };
    return typeof game === "string" ? { index, status: game } : { index, status: "saved", info: { name: game.name, sceneId: game.place, savedAt: game.savedAt, playedMs: game.playedMs } };
  }),
};
