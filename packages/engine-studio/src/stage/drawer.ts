// Who draws the pieces: a `PixelStudio` for each one, that keeps its model open. Browser only.
import { PixelStudio } from "../pixel/studio";
import { toCanvas } from "../pixel/kit";
import { extractPalette } from "../pixel/pixels";
import { forPicture, type Settings } from "../pixel/settings";
import { cropped, nativeView, trimmed } from "./native";
import type { Drawer, Drawn, Piece } from "./stage";

/** Browsers allow some sixteen canvases with WebGL at once, and the game needs its own. */
const MOST = 10;
/** Units from one corner to the other of the biggest model, with some room. */
const WHOLE = 4.4;
/** The picture that is being replaced is still seen for a moment. */
const KEEP_MS = 4000;

const urlOf = (canvas: HTMLCanvasElement) => new Promise<string>((ready, failed) => canvas.toBlob((blob) => (blob ? ready(URL.createObjectURL(blob)) : failed(new Error("The drawing could not be made."))), "image/png"));

async function pixelsOf(url: string) {
  const image = new Image(); image.src = url; await image.decode();
  const scale = Math.min(1, 480 / image.naturalWidth), canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true })!; context.imageSmoothingEnabled = false; context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

export function createDrawer(): Drawer {
  const studios = new Map<string, PixelStudio>(), opened = new Map<string, readonly File[]>(), urls = new Map<string, string[]>(), palettes = new Map<string, Promise<string[]>>();
  const forget = (id: string) => { const old = urls.get(id) ?? []; urls.delete(id); if (old.length) setTimeout(() => old.forEach((url) => URL.revokeObjectURL(url)), KEEP_MS); };

  /** Its settings for the room: the size it has there, and the whole of it in sight. */
  function settingsOf(piece: Piece, studio: PixelStudio, rough: boolean): Settings {
    const settings: Settings = { ...(piece.kind === "picture" ? forPicture(piece.settings, studio.opaque(piece.settings)) : piece.settings), angle: piece.angle, size: 160 };
    // While it turns it is not measured each time: this holds any model (`PixelStudio.load` makes them that size), whichever way it looks.
    const { span, targetY } = rough ? { span: WHOLE, targetY: studio.height / 2 } : studio.fit(settings, [piece.angle]);
    return { ...settings, ...nativeView({ span, targetY, tall: studio.height, elevation: settings.elevation }, piece.height) };
  }

  return {
    async open(id, files) {
      if (studios.size >= MOST) throw new Error(`There are already ${MOST} pieces open, the most that a browser holds. Take one away first.`);
      const studio = new PixelStudio(); studios.set(id, studio); opened.set(id, files);
      const loaded = files.length ? await studio.load(files) : { clips: ["idle", "walk", "wave"], name: "explorer", pictures: undefined };
      if (!loaded) throw new Error("It was closed before it had opened.");
      return { name: loaded.name, kind: loaded.pictures ? "picture" : "model", clips: loaded.clips, ...(loaded.pictures ? { height: loaded.pictures.frames[0]?.height } : {}) };
    },
    async draw(piece, rough = false) {
      const studio = studios.get(piece.id); if (!studio) return [];
      const settings = { ...settingsOf(piece, studio, rough), ...(rough ? { samples: 1 } : {}) }, foot = studio.foot(settings), out: Drawn[] = [], made: string[] = [];
      let previous: ReturnType<PixelStudio["frame"]> | undefined;
      for (let i = 0; i < settings.frames; i++) {
        const frame = previous = studio.frame(i, settings, piece.angle, previous), cut = trimmed({ width: frame.width, height: frame.height, data: frame.final }); if (!cut) continue;
        const layer = (data: Uint8ClampedArray) => urlOf(toCanvas(cropped({ width: frame.width, height: frame.height, data }, cut.box))), [url, normal] = await Promise.all([piece.lit ? layer(frame.albedo) : urlOf(toCanvas(cut.picture)), piece.lit ? layer(frame.normal) : undefined]); made.push(url); if (normal) made.push(normal); out.push({ url, ...(normal ? { normal } : {}), box: cut.box, foot });
      }
      if (!studios.has(piece.id)) { made.forEach((url) => URL.revokeObjectURL(url)); return []; }
      forget(piece.id); urls.set(piece.id, made); return out;
    },
    colours(from, count) {
      const key = `${from.join(" ")} ${count}`, known = palettes.get(key); if (known) return known;
      const reading = (async () => {
        // One that does not arrive does not spoil the rest.
        const read = await Promise.all(from.map((url) => pixelsOf(url).catch(() => null))), pictures = read.filter((data): data is Uint8ClampedArray<ArrayBuffer> => data !== null);
        return pictures.length ? extractPalette(pictures, count) : [];
      })();
      palettes.set(key, reading); return reading;
    },
    files: (id) => opened.get(id) ?? [],
    read: async (url) => new Uint8Array(await (await fetch(url)).arrayBuffer()),
    close(id) { studios.get(id)?.dispose(); studios.delete(id); opened.delete(id); forget(id); },
  };
}
