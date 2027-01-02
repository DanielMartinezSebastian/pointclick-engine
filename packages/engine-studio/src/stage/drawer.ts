// Who draws the pieces: a `PixelStudio` for each model that is open, however many pieces are made of it, and one canvas for all of them. Browser only.
import { WebGLRenderer } from "three";
import { applyLayers } from "../paint/layers";
import { beatAt, beatsOf } from "../paint/timeline";
import { PixelStudio } from "../pixel/studio";
import { DIRECTIONS, toCanvas } from "../pixel/kit";
import { extractPalette, type Frame } from "../pixel/pixels";
import { forPicture, LAYERS, type Layer, type Settings } from "../pixel/settings";
import type { Rect } from "../pixel/sheet";
import { cropped, nativeView, trimmed } from "./native";
import { toAseprite, type Origin } from "./toAseprite";
import type { Drawer, Drawn, Inspected, Opened, Piece } from "./stage";

/** Units from one corner to the other of the biggest model, with some room. */
const WHOLE = 4.4;
/** The picture that is being replaced is still seen for a moment. */
const KEEP_MS = 4000;
/** Pixels around the drawing, to paint outside it; and those that are seen of them. */
const ROOM = 16, AROUND = 6;

const urlOf = (canvas: HTMLCanvasElement) => new Promise<string>((ready, failed) => canvas.toBlob((blob) => (blob ? ready(URL.createObjectURL(blob)) : failed(new Error("The drawing could not be made."))), "image/png"));

async function imageData(url: string) {
  const image = new Image(); image.src = url; await image.decode();
  const scale = Math.min(1, 480 / image.naturalWidth), canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true })!; context.imageSmoothingEnabled = false; context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** The frames of a piece before anybody paints on them: painting does not draw the model again. */
interface Bare { key: string; frames: Frame[]; foot: { x: number; y: number } }
/** The same frames on a paper of that size, and nothing out of it: its foot is in the middle of its lower edge. */
function papered(frames: readonly Frame[], foot: { x: number; y: number }, [width, height]: readonly [number, number]): Omit<Bare, "key"> {
  const at = { x: Math.floor(width / 2), y: height }, left = foot.x - at.x, top = foot.y - at.y;
  const laid = (from: Uint8ClampedArray, wide: number, high: number) => { const out = new Uint8ClampedArray(width * height * 4); for (let y = Math.max(0, -top); y < Math.min(height, high - top); y++) { const first = Math.max(0, -left), last = Math.min(width, wide - left); if (last > first) out.set(from.subarray(((y + top) * wide + first + left) * 4, ((y + top) * wide + last + left) * 4), (y * width + first) * 4); } return out; };
  return { foot: at, frames: frames.map((frame) => ({ ...frame, ...Object.fromEntries((Object.keys(LAYERS) as Layer[]).map((layer) => [layer, laid(frame[layer], frame.width, frame.height)])), width, height })) };
}
/** What has been opened, and the pieces that are made of it. */
interface Model { studio: PixelStudio; opened: Promise<Opened>; users: Set<string> }

export function createDrawer(): Drawer {
  const studios = new Map<string, PixelStudio>(), models = new Map<readonly File[], Model>(), opened = new Map<string, readonly File[]>(), urls = new Map<string, string[]>(), palettes = new Map<string, Promise<string[]>>(), bare = new Map<string, Bare>();
  let renderer: WebGLRenderer | null = null, whole: string | null = null;
  const forget = (id: string) => { const old = urls.get(id) ?? []; urls.delete(id); if (old.length) setTimeout(() => old.forEach((url) => URL.revokeObjectURL(url)), KEEP_MS); };

  /** Its settings for the room: the size it has there, and the whole of it in sight. */
  function settingsOf(piece: Piece, studio: PixelStudio, rough: boolean): Settings {
    const settings: Settings = { ...(piece.kind === "picture" ? forPicture(piece.settings, studio.opaque(piece.settings)) : piece.settings), angle: piece.angle, size: 160 };
    // While it turns it is not measured each time: this holds any model (`PixelStudio.load` makes them that size), whichever way it looks.
    const { span, targetY } = rough ? { span: WHOLE, targetY: studio.height / 2 } : studio.fit(settings, [piece.angle]), view = nativeView({ span, targetY, tall: studio.height, elevation: settings.elevation }, piece.height), unit = view.span / view.size;
    return { ...settings, ...view, size: view.size + ROOM, span: (view.size + ROOM) * unit, ...(rough ? { samples: 1 } : {}) };
  }
  function framesOf(piece: Piece, rough = false): Bare | null {
    const studio = studios.get(piece.id); if (!studio) return null; const key = JSON.stringify([piece.settings, piece.angle, piece.height, piece.paper, rough]), known = bare.get(piece.id); if (known?.key === key) return known;
    const settings = settingsOf(piece, studio, rough), frames: Frame[] = []; for (let i = 0; i < settings.frames; i++) frames.push(studio.frame(i, settings, piece.angle, frames.at(-1)));
    const foot = studio.foot(settings), made = { key, ...(piece.paper ? papered(frames, foot, piece.paper) : { frames, foot }) }; bare.set(piece.id, made); return made;
  }
  /** With what is painted on it. */
  const finished = (piece: Piece, { frames, foot }: Bare, index: number) => applyLayers(frames[beatAt(piece, index).of % frames.length]!, foot, piece.paint, piece, index);
  /** The file of Aseprite that it came from, if it is still seen as it is there. */
  function originOf(piece: Piece, studio: PixelStudio): Origin | undefined {
    const { aseprite } = studio, { settings: s } = piece, taken = aseprite && studio.taken(s); if (!aseprite || !taken || s.sheet !== "none" || s.cutout || s.palette !== "render" || piece.angle || s.stretch !== 100 || s.twist || s.grid || piece.height !== taken.height) return undefined;
    return { bytes: aseprite.bytes, at: { x: taken.box.x + taken.width / 2, y: taken.box.y + taken.height }, clips: aseprite.clips };
  }

  return {
    async open(id, files) {
      let model = models.get(files);
      if (!model) {
        const studio = new PixelStudio(undefined, (renderer ??= new WebGLRenderer({ alpha: true, antialias: false })));
        model = { studio, users: new Set(), opened: (async () => {
          const loaded = files.length ? await studio.load(files) : { clips: ["idle", "walk", "wave"], name: "explorer", pictures: undefined };
          if (!loaded) throw new Error("It was closed before it had opened.");
          return { name: loaded.name, kind: loaded.pictures ? "picture" as const : "model" as const, clips: loaded.clips, ...(loaded.pictures ? { height: loaded.pictures.frames[0]?.height } : {}) };
        })() };
        models.set(files, model);
      }
      model.users.add(id); studios.set(id, model.studio); opened.set(id, files); return model.opened;
    },
    async draw(piece, rough = false) {
      const made = framesOf(piece, rough), /** Whether it has normals of its own. */ looks = piece.lit && (!piece.flat || piece.paint?.some(({ relief }) => relief)); if (!made) return []; const out: Drawn[] = [], kept: string[] = [];
      const cuts = beatsOf(piece).map(({ hold }, i) => { const frame = finished(piece, made, i); return { hold, frame, cut: trimmed({ width: frame.width, height: frame.height, data: frame.final }) }; }); if (cuts.every(({ cut }) => !cut)) { forget(piece.id); return []; }
      for (const { hold, frame, cut: seen } of cuts) {
        // One with nothing in it is seen as nothing for as long as it lasts.
        const cut = seen ?? { box: { x: made.foot.x, y: made.foot.y - 1, width: 1, height: 1 }, picture: { width: 1, height: 1, data: new Uint8ClampedArray(4) } };
        const layer = (data: Uint8ClampedArray) => urlOf(toCanvas(cropped({ width: frame.width, height: frame.height, data }, cut.box)));
        const [url, normal] = await Promise.all([piece.lit ? layer(frame.albedo) : urlOf(toCanvas(cut.picture)), looks ? layer(frame.normal) : undefined]); kept.push(url); if (normal) kept.push(normal); out.push({ url, ...(normal ? { normal } : {}), ...(hold > 1 ? { hold } : {}), box: cut.box, foot: made.foot });
      }
      if (!studios.has(piece.id)) { kept.forEach((url) => URL.revokeObjectURL(url)); return []; }
      forget(piece.id); urls.set(piece.id, kept); return out;
    },
    look(piece, fresh = false) {
      const studio = studios.get(piece.id); if (!studio) return null; if (piece.kind === "model") return { clips: [] };
      const sheet = fresh ? studio.detect(piece.settings) : undefined, settings = { ...piece.settings, ...sheet }, taken = studio.taken(settings);
      return { clips: studio.animations(settings), ...(studio.aseprite ? { exact: true } : {}), ...(sheet ? { sheet } : {}), ...(taken ? { height: taken.height, box: taken.box, whole: taken.whole } : {}) };
    },
    inspect(piece, index): Inspected | null {
      const made = framesOf(piece); if (!made) return null; const frame = finished(piece, made, index), { width, height } = frame, solid = trimmed({ width, height, data: frame.final })?.box ?? { x: made.foot.x - 8, y: made.foot.y - 16, width: 16, height: 16 };
      const x = Math.max(0, solid.x - AROUND), y = Math.max(0, solid.y - AROUND), box: Rect = whole === piece.id ? { x: 0, y: 0, width, height } : { x, y, width: Math.min(width, solid.x + solid.width + AROUND) - x, height: Math.min(height, solid.y + solid.height + AROUND) - y };
      return { width: box.width, height: box.height, foot: { x: made.foot.x - box.x, y: made.foot.y - box.y }, layers: Object.fromEntries((Object.keys(LAYERS) as Layer[]).map((layer) => [layer, cropped({ width, height, data: frame[layer] }, box).data])) as Inspected["layers"] };
    },
    blank: async (width, height, name) => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; const blob = await new Promise<Blob | null>((ready) => canvas.toBlob(ready, "image/png")); return new File([blob!], `${name.replace(/[\\/:*?"<>|]/g, "-")}.png`, { type: "image/png" }); },
    wide(id) { whole = id; },
    aseprite(piece) {
      const made = framesOf(piece), studio = studios.get(piece.id); if (!made || !studio) return null;
      return toAseprite({ piece, layers: piece.paint, foot: made.foot, name: piece.name, origin: originOf(piece, studio), pictures: made.frames.map((frame) => ({ width: frame.width, height: frame.height, data: piece.lit ? frame.albedo : frame.final })) });
    },
    own(piece, count) {
      const studio = studios.get(piece.id); if (!studio) return []; const settings = settingsOf(piece, studio, false), free: Settings = { ...settings, palette: "render", outline: "none", innerLines: 0, dither: false, orphans: false, tint: [1, 1, 1] }, layer = piece.lit ? "albedo" : "final", pictures: Uint8ClampedArray[] = [];
      // From every side and at several moments: the colours have to do for all of it.
      for (const { angle } of DIRECTIONS[piece.kind === "model" ? 4 : 1]) for (const i of new Set([0, Math.floor(settings.frames / 2)])) pictures.push(studio.frame(i, free, piece.angle + angle)[layer].slice());
      return extractPalette(pictures, count);
    },
    colours(from, count) {
      const key = `${from.join(" ")} ${count}`, known = palettes.get(key); if (known) return known;
      const reading = (async () => {
        // One that does not arrive does not spoil the rest.
        const read = await Promise.all(from.map((url) => imageData(url).catch(() => null))), pictures = read.filter((data): data is Uint8ClampedArray<ArrayBuffer> => data !== null);
        return pictures.length ? extractPalette(pictures, count) : [];
      })();
      palettes.set(key, reading); return reading;
    },
    files: (id) => opened.get(id) ?? [],
    read: async (url) => new Uint8Array(await (await fetch(url)).arrayBuffer()),
    close(id) {
      const files = opened.get(id), model = files && models.get(files); studios.delete(id); opened.delete(id); bare.delete(id); forget(id); if (!model) return;
      model.users.delete(id); if (model.users.size) return; model.studio.dispose(); models.delete(files);
      if (!models.size && renderer) { renderer.dispose(); renderer.forceContextLoss(); renderer = null; }
    },
  };
}
