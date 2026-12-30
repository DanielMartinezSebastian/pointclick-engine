// What is saved: sheets for each layer, loose frames, their description, and the code the engine needs. Browser only (it writes PNG with a canvas).
import { zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { paletteColors, type Layer, type Settings } from "./settings";
import { enlarge, paintCell, paintSheet, type Picture, type Placed, type Sheet, type Trim } from "./sheet";

/** Clockwise as seen from above, starting with the character facing the player. `angle` is how much the view turns. */
export const DIRECTIONS: Record<1 | 4 | 8, readonly { id: string; angle: number }[]> = {
  1: [{ id: "front", angle: 0 }],
  4: [{ id: "south", angle: 0 }, { id: "west", angle: 90 }, { id: "north", angle: 180 }, { id: "east", angle: 270 }],
  8: ["south", "south-west", "west", "north-west", "north", "north-east", "east", "south-east"].map((id, i) => ({ id, angle: i * 45 })),
};

export const slug = (text: string) => text.replace(/^\d+:/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sprite";

export function toCanvas({ width, height, data }: Picture): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  canvas.getContext("2d")!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0); return canvas;
}

export async function png(picture: Picture): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => toCanvas(picture).toBlob(resolve, "image/png"));
  if (!blob) throw new Error("No se pudo crear el PNG. Prueba con menos fotogramas, direcciones o aumento.");
  return new Uint8Array(await blob.arrayBuffer());
}

export type Job = { sheet: Sheet; settings: Settings; trim: Trim; scale: number; name: string; credit?: string; directions: readonly { id: string; angle: number }[] };

/** Everything needed to use the sheet: where each frame is, where it goes, how long it lasts. In pixels of the saved picture. */
export function describe({ sheet, settings, trim, scale, name, credit, directions }: Job, layers: Partial<Record<Layer, string>>) {
  return {
    version: 3, name, credit, trim, scale, layers, width: sheet.width * scale, height: sheet.height * scale, pivot: { x: sheet.pivot.x * scale, y: sheet.pivot.y * scale }, palette: [...paletteColors(settings)],
    frames: sheet.cells.map((c) => ({
      clip: slug(c.clip), direction: c.direction, angle: directions.find((d) => d.id === c.direction)?.angle ?? 0, index: c.index, x: c.at.x * scale, y: c.at.y * scale, width: c.at.width * scale, height: c.at.height * scale,
      /** From the corner of the drawing to the point between its feet. */
      anchor: { x: (sheet.pivot.x + sheetLeft(sheet, trim) - c.cut.x) * scale, y: (sheet.pivot.y + sheetTop(sheet, trim) - c.cut.y) * scale }, durationMs: Math.round(1000 / settings.fps),
    })),
    settings,
  };
}
// The pivot of a sheet is measured from its common box; a frame cut to its own pixels starts somewhere else.
const sheetLeft = (sheet: Sheet, trim: Trim) => trim === "none" ? 0 : Math.min(...sheet.cells.map((c) => c.cut.x)), sheetTop = (sheet: Sheet, trim: Trim) => trim === "none" ? 0 : Math.min(...sheet.cells.map((c) => c.cut.y));

const text = (s: string) => new TextEncoder().encode(s), number = (n: number) => String(n + 1).padStart(4, "0");
const fileOf = (c: Placed) => `${slug(c.clip)}-${c.direction}_${number(c.index)}`;

/** The light of the lab as a picture that wraps around: for the reflections of a scene with volume (`<Environment files="…">`). */
export function environment(settings: Settings): Picture {
  const width = 128, height = 64, data = new Uint8ClampedArray(width * height * 4), channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const side = settings.light * Math.PI / 180, up = settings.lightHeight * Math.PI / 180, key = [Math.sin(side) * Math.cos(up), Math.sin(up), Math.cos(side) * Math.cos(up)] as const;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const lat = Math.PI / 2 - (y + .5) / height * Math.PI, lon = (x + .5) / width * Math.PI * 2 - Math.PI, d = [Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)] as const;
    const facing = Math.max(0, d[0] * key[0] + d[1] * key[1] + d[2] * key[2]), sun = (facing ** 60 + facing ** 4 * .25) * settings.keyLight / 100, sky = (.45 + .55 * (d[1] * .5 + .5)) * settings.fillLight / 100, i = (y * width + x) * 4;
    for (let c = 0; c < 3; c++) data[i + c] = channel(settings.fillColor, c) * sky + channel(settings.keyColor, c) * sun; data[i + 3] = 255;
  }
  return { width, height, data };
}

function characterCode(name: string, job: Job, roles: { rest: string; walk: string }, lit: boolean) {
  const foot = (job.sheet.cells[0]!.cut.height - job.sheet.pivot.y) * job.scale, count = (clip: string) => job.sheet.cells.filter((c) => c.clip === clip && c.direction === "south").length, id = slug(name), variable = id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()).replace(/^\d/, "_$&");
  return `import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";

// Copy the folder "frames" to public/sprites/${id}, or change this path.
const ROOT = "/sprites/${id}";
const clip = (name: string, count: number): CharacterClip => {
  const files = Array.from({ length: count }, (_, i) => \`\${ROOT}/\${name}_\${String(i + 1).padStart(4, "0")}\`);
  return { frames: files.map((f) => \`\${f}.png\`), ${lit ? "" : "normalFrames: files.map((f) => `${f}_normal.png`), "}fps: ${job.settings.fps}${foot > 0 ? `, foot: ${foot}` : ""} };
};
const all = (name: string, count: number) => ({ north: clip(\`\${name}-north\`, count), south: clip(\`\${name}-south\`, count), west: clip(\`\${name}-west\`, count), east: clip(\`\${name}-east\`, count) });
const rest = all("${slug(roles.rest)}", ${count(roles.rest)});

export const ${variable}: CharacterDefinition = {
  id: "${id}",
  clips: { idle: rest.south, ...all("${slug(roles.walk)}", ${count(roles.walk)}) },
  stand: rest,
  idleLoop: true,
};
// Drawn at the size of its pixels in a scene with \`pixelArt\`. Without it, \`size\` says how big it is.
`;
}

function objectCode(name: string, job: Job) {
  const id = slug(name), cells = job.sheet.cells, first = cells[0]!, clips = [...new Set(cells.map((c) => c.clip))], main = clips.length > 1 ? slug(first.clip) : "main";
  return `import type { SceneSprite } from "@pointclick-engine/engine-core";

// Copy the folder "frames" to public/sprites/${id}, or change this path.
const ROOT = "/sprites/${id}", WIDTH = ${first.cut.width * job.scale}, HEIGHT = ${first.cut.height * job.scale};

/** The object with its base on the pixel (x, y) of a background of [width, height]. \`baseZ\` puts it in front of or behind who walks by. */
export const ${id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()).replace(/^\d/, "_$&")} = (x: number, y: number, [width, height]: [number, number], baseZ?: number): SceneSprite => ({
  id: "${id}", animation: "${main}", baseZ,
  animations: {${clips.map((clip) => `
    "${clips.length > 1 ? slug(clip) : main}": { fps: ${job.settings.fps}, loop: true, frames: Array.from({ length: ${cells.filter((c) => c.clip === clip && c.direction === first.direction).length} }, (_, i) => ({
      image: \`\${ROOT}/${slug(clip)}-${first.direction}_\${String(i + 1).padStart(4, "0")}.png\`, rect: [(x - WIDTH / 2) / width, (y - HEIGHT) / height, WIDTH / width, HEIGHT / height],
    })) },`).join("")}
  },
});
`;
}

export type KitOptions = { layers: readonly Layer[]; frames: boolean; /** What the engine gets as colour. */ lit: boolean; roles: { rest: string; walk: string } | null };

/** The whole lot in a ZIP. */
export async function buildKit(job: Job, options: KitOptions, progress: (done: number, total: number) => void): Promise<Uint8Array> {
  const { sheet, scale, settings, name } = job, id = slug(name), files: Record<string, Uint8Array> = {}, total = options.layers.length + (options.frames ? sheet.cells.length : 0); let done = 0;
  const step = async () => { progress(++done, total); if (done % 6 === 0) await new Promise((r) => setTimeout(r)); };
  const layerFiles: Partial<Record<Layer, string>> = {};
  for (const layer of options.layers) { const file = layer === "final" ? `${id}.png` : `${id}-${layer}.png`; layerFiles[layer] = file; files[file] = await png(enlarge(paintSheet(sheet, layer), scale)); await step(); }
  if (options.frames) for (const cell of sheet.cells) {
    files[`frames/${fileOf(cell)}.png`] = await png(enlarge(paintCell(cell, options.lit ? "final" : "albedo"), scale));
    if (!options.lit) files[`frames/${fileOf(cell)}_normal.png`] = await png(enlarge(paintCell(cell, "normal"), scale));
    await step();
  }
  files[`${id}.json`] = text(JSON.stringify(describe(job, layerFiles), null, 2));
  files["environment.png"] = await png(environment(settings));
  if (options.frames) files[`${id}.ts`] = text(options.roles ? characterCode(name, job, options.roles, options.lit) : objectCode(name, job));
  const colours = paletteColors(settings); if (colours.length) files["palette.hex"] = text(colours.map((c) => c.slice(1)).join("\n") + "\n");
  files["README.txt"] = text([
    name, job.credit ? `Model: ${job.credit}` : "", "", "Made with the 3D to pixels lab of Point & Click Engine.", "",
    `${id}.png            the drawing, lit as in the lab`, options.layers.includes("albedo") ? `${id}-albedo.png     its colours without light: use it with the normals` : "", options.layers.includes("normal") ? `${id}-normal.png     which way each pixel faces (X right, Y up, Z towards the viewer)` : "",
    options.layers.includes("emissive") ? `${id}-emissive.png   what shines by itself` : "", options.layers.includes("depth") ? `${id}-depth.png      how close each pixel is (white, closest)` : "", options.layers.includes("material") ? `${id}-material.png   red: occlusion, green: roughness, blue: metal` : "",
    `${id}.json           where each frame is, its anchor and its time`, "environment.png     the light of the lab, for reflections in scenes with volume", options.frames ? `frames/ and ${id}.ts  ready for the engine` : "", "",
    `Every pixel is exact: enlarge it only by whole numbers and without smoothing.${job.credit ? " Check the licence of the model before publishing." : ""}`,
  ].filter((l, i, all) => l || all[i - 1]).join("\n"));
  return zipSync(files, { level: 0 });
}
