// The studio without a mouse: what an agent (or a test) uses. Everything goes in and comes out as JSON, and what goes wrong says what and how to put it right.
import { getSceneState } from "@pointclick-engine/engine-core";
import { getStudioOverrides, setStudioOverrides, type StudioOverrides } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { STYLES } from "./pixel/settings";
import { picture } from "./panels/eye";
import { done, failed, type Result } from "./result";
import { gridOf } from "./stage/native";
import type { Piece, PieceChange, Stage, StudioFile } from "./stage/stage";

const COMMANDS = {
  help: "() → what there is",
  observe: "() → the room that is seen, its pixels, its pieces and what is switched off",
  open: "({ url, id?, x?, y?, height? }) → opens a model or a picture and stands it in the room. x and y are the pixel of its foot",
  change: "(id, { x?, y?, height?, angle?, depthRow?, hidden?, locked?, scene?, settings? }) → what is not said stays as it is",
  style: "(id, name) → one of the styles of `help`",
  remove: "(id)",
  view: "({ lights?, shadows?, atmosphere?, sky?, weather?, particles?, cameraEffects?, time?, quality? }) → what is seen. `time: false` freezes what moves by itself, so that two pictures can be compared",
  snapshot: "() → { png, width, height, pieces }: what is seen, as a data URL, and the box of each piece in it, in its pixels",
  save: "() → the pieces as text",
  restore: "(what `save` gave) → opens again those that have a `url`",
  zip: "() → the ZIP that the button downloads, in base64",
} as const;

export function createStudioApi(stage: Stage) {
  const wrong = (error: unknown, code: string, hint?: string) => failed(code, error instanceof Error ? error.message : String(error), hint);
  const api = {
    help: () => done({ commands: COMMANDS, styles: STYLES.map(({ id, name }) => ({ id, name })) }),
    observe() {
      const { sceneId, scene } = getSceneState(), [columns, rows] = gridOf(scene), { pieces, selected, busy, clips } = stage.getState();
      return done({ scene: sceneId, columns, rows, selected, busy: [...busy], view: { ...getStudioOverrides() }, pieces: pieces.map(({ settings, ...piece }) => ({ ...piece, clips: clips[piece.id] ?? [], palette: settings.palette, frames: settings.frames })) });
    },
    async open({ url, ...where }: { url: string; id?: string; x?: number; y?: number; height?: number }): Promise<Result<Piece>> {
      if (!url) return failed("no-url", "`open` needs the address of the file.", 'open({ url: "/models/chair.glb" })');
      try {
        const answer = await fetch(url); if (!answer.ok) return failed("not-found", `${url}: ${answer.status}.`);
        return await stage.open([new File([await answer.blob()], decodeURIComponent(new URL(url, location.href).pathname.split("/").pop() || "piece"))], { ...where, url });
      } catch (error) { return wrong(error, "cannot-fetch", "It has to be on this site, or on one that allows it."); }
    },
    change: (id: string, change: PieceChange) => stage.change(id, change),
    style: (id: string, name: string) => stage.style(id, name),
    remove: async (id: string) => stage.remove(id),
    view(change: Partial<StudioOverrides> = {}) {
      const known = getStudioOverrides(), odd = Object.keys(change).find((key) => !(key in known));
      return odd ? failed("no-such-layer", `There is no layer "${odd}".`, `There are: ${Object.keys(known).join(", ")}.`) : done({ ...setStudioOverrides(change) });
    },
    async snapshot(): Promise<Result<{ png: string; width: number; height: number; pieces: { id: string; x: number; y: number; width: number; height: number }[] }>> {
      if (stage.getState().busy.length) return failed("busy", "Something is still being drawn.", "Wait for the answer of the last order.");
      const seen = await picture(); if (!seen) return failed("nothing-to-see", "The game is not being drawn.");
      return done({ png: seen.png, width: seen.width, height: seen.height, pieces: stage.boxes().map(({ id, x, y, width, height }) => { const [left, top] = seen.at(x, y), [right, bottom] = seen.at(x + width, y + height); return { id, x: Math.round(left), y: Math.round(top), width: Math.round(right - left), height: Math.round(bottom - top) }; }) });
    },
    save: () => done(stage.save()),
    async restore(session: StudioFile): Promise<Result<string[]>> {
      const without = session?.pieces?.filter((piece) => !piece.url).map((piece) => piece.id) ?? []; if (without.length) return failed("no-files", `These pieces have no \`url\` to be opened from: ${without.join(", ")}.`, "Open the ZIP with the button of the studio: it has their files.");
      try {
        const files: Record<string, File[]> = {}; for (const piece of session.pieces) { const answer = await fetch(piece.url!); if (!answer.ok) return failed("not-found", `${piece.url}: ${answer.status}.`); files[piece.id] = [new File([await answer.blob()], piece.url!.split("/").pop()!)]; }
        return await stage.restore(session, files);
      } catch (error) { return wrong(error, "cannot-restore"); }
    },
    async zip(): Promise<Result<string>> {
      const made = await stage.zip(); if (!made.ok) return made;
      let text = ""; for (let i = 0; i < made.value.length; i += 32768) text += String.fromCharCode(...made.value.subarray(i, i + 32768)); return done(btoa(text));
    },
  };
  return api;
}
export type StudioApi = ReturnType<typeof createStudioApi>;

declare global { interface Window { /** Only while the studio is open. */ __studio?: StudioApi } }
