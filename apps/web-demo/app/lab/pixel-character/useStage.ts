"use client";

// The scene that is being put together: its set, with a look of its own, and the drawings that have been left in it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { strFromU8, unzipSync, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { baseOf, compose, hasFloor, maskGlow, paintSky, seenAt, type Backdrop, type Drawing, type Piece, type Space } from "./compose";
import { DIRECTIONS, png, slug, toCanvas } from "./kit";
import { extractPalette } from "./pixels";
import { describeScene, sceneCode, type SceneData } from "./sceneKit";
import { PERSON, SETS, type SceneSet } from "./sets";
import { DEFAULTS, SIZES, forPicture, paletteColors, type Settings } from "./settings";
import { layOut, paintCell, type Shot } from "./sheet";
import type { PixelStudio } from "./studio";

/** `set`: one of those that come with the lab, "own" if it was opened from a file, or nothing. `ambient` is that of the engine, in %. */
export type StageLook = { set: string; width: number; height: number; top: string; bottom: string; shadows: number; floorRow: number; ambient: number; settings: Settings };
export const LIVE = "live", FRAMES: readonly (readonly [number, number])[] = [[256, 144], [320, 180], [320, 200], [352, 198], [384, 216], [480, 270]];

const START: StageLook = {
  set: "", width: 320, height: 180, top: "#2c3f4c", bottom: "#2c3f4c", shadows: 35, floorRow: 110, ambient: 100,
  settings: { ...DEFAULTS, size: 320, samples: 3, clip: "static", frames: 1, motion: "none", outline: "none", islands: 0, palette: "custom" },
};
const LIVE_PLACE = { x: 160, y: 150, flip: false, up: 0, solid: true, hidden: false };
const PROJECT = "scene.lab.json";

/** The drawing of a cycle, tight to all of its frames. */
export function drawingOf(shots: readonly Shot[], foot: { x: number; y: number }, fps: number): Drawing {
  const sheet = layOut(shots, "set", foot), { width, height } = sheet.cells[0]!.cut, frames = sheet.cells.map((c) => paintCell(c, "final").data);
  return { width, height, foot: { ...sheet.pivot, y: Math.min(height, Math.max(1, sheet.pivot.y)) }, base: baseOf(width, height, frames[0]!), fps, frames: frames.length > 1 && frames.every((f) => f.every((v, i) => v === frames[0]![i])) ? [frames[0]!] : frames };
}

async function pixelsOf(data: Uint8Array): Promise<{ width: number; height: number; data: Uint8ClampedArray }> {
  const image = await createImageBitmap(new Blob([data as BlobPart], { type: "image/png" }), { premultiplyAlpha: "none", colorSpaceConversion: "none" }), canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!; context.drawImage(image, 0, 0); image.close(); return { width: canvas.width, height: canvas.height, data: context.getImageData(0, 0, canvas.width, canvas.height).data };
}

/** Someone who walks four ways, drawn at a size of the scene. */
function walker(tool: PixelStudio, settings: Settings, roles: { rest: string; walk: string }): CharacterDefinition {
  const shots: Shot[] = [], resting = { ...settings, clip: roles.rest, frames: 1 }, walking = { ...settings, clip: roles.walk, frames: 8 }, foot = tool.foot(settings);
  for (const { id, angle } of DIRECTIONS[4]) { shots.push({ frame: tool.frame(0, resting, settings.angle + angle), clip: "rest", direction: id, index: 0 }); for (let index = 0; index < 8; index++) shots.push({ frame: tool.frame(index, walking, settings.angle + angle), clip: "walk", direction: id, index }); }
  const sheet = layOut(shots, "pivot", foot), { cells } = sheet, clip = (name: string, way: string, fps: number): CharacterClip => ({ frames: cells.filter((c) => c.clip === name && c.direction === way).map((c) => toCanvas(paintCell(c, "final")).toDataURL()), fps, loop: true, foot: Math.max(0, cells[0]!.cut.height - sheet.pivot.y) });
  const four = (name: string, fps: number) => ({ north: clip(name, "north", fps), south: clip(name, "south", fps), west: clip(name, "west", fps), east: clip(name, "east", fps) }), rest = four("rest", 1);
  return { id: `lab-walker-${Date.now()}`, clips: { idle: rest.south, ...four("walk", 10) }, stand: rest, idleLoop: true };
}

export type Playing = { data: SceneData; files: Record<string, string>; character: CharacterDefinition };

export function useStage(report: (text: string) => void) {
  const [look, setLook] = useState<StageLook>(START), [pieces, setPieces] = useState<Piece[]>([]), [live, setLiveDrawing] = useState<{ drawing: Drawing; name: string; credit?: string } | null>(null), [place, setPlace] = useState(LIVE_PLACE);
  const [selected, setSelected] = useState<string>(LIVE), [backdrop, setBackdrop] = useState<Backdrop | null>(null), [space, setSpace] = useState<Space | null>(null), [smooth, setSmooth] = useState<string | null>(null), [opened, setOpened] = useState(0), [own, setOwn] = useState<{ name: string; credit?: string } | null>(null), [working, setWorking] = useState(false);
  const tool = useRef<PixelStudio | null>(null), shown = useRef(""), source = useRef<File[]>([]), next = useRef(1), alive = useRef(true), wanted = useRef(look);
  useEffect(() => { alive.current = true; return () => { alive.current = false; tool.current?.dispose(); tool.current = null; shown.current = ""; }; }, []);
  useEffect(() => { wanted.current = look; }, [look]);

  /** The studio of the set, that is not that of the model: each one keeps what it has open. */
  const ready = useCallback(async () => { if (!tool.current) { const { PixelStudio: Studio } = await import("./studio"); tool.current ??= new Studio(8); } return tool.current; }, []);
  const preset: SceneSet | undefined = SETS.find((s) => s.id === look.set);

  /** The colours that best tell the set, with its sky. */
  const ownColours = (studio: PixelStudio, l: StageLook, count: number) => {
    studio.ratio = l.height / l.width; const f = studio.frame(0, { ...l.settings, palette: "render", outline: "none", innerLines: 0, dither: false, orphans: false }); paintSky(f, l.top, l.bottom, [], false); return extractPalette([f.final], count);
  };

  // The set is drawn once the hand rests, and only when something of it changes.
  const { set, width, height, top, bottom, settings } = look;
  useEffect(() => {
    if (!set) return; let cancelled = false;
    const timer = window.setTimeout(() => void ready().then((studio) => {
      if (cancelled || !alive.current || (set === "own" && shown.current !== "own")) return;
      if (set !== "own" && shown.current !== set) { studio.show(SETS.find((s) => s.id === set)!.make()); shown.current = set; }
      studio.ratio = height / width; const f = studio.frame(0, settings); paintSky(f, top, bottom, paletteColors(settings), settings.dither);
      const canvas = document.createElement("canvas"); studio.preview(canvas, 0, settings, Math.min(1280, width * 4)); const under = document.createElement("canvas"); under.width = canvas.width; under.height = canvas.height;
      const context = under.getContext("2d")!, sky = context.createLinearGradient(0, 0, 0, under.height); sky.addColorStop(0, top); sky.addColorStop(1, bottom); context.fillStyle = sky; context.fillRect(0, 0, under.width, under.height); context.drawImage(canvas, 0, 0);
      setSmooth(under.toDataURL("image/webp", .9)); setSpace(studio.space(settings)); setBackdrop({ ...f, emissive: maskGlow(f.emissive) });
    }).catch(() => report("No se pudo dibujar el escenario. Cierra otras pestañas con 3D y vuelve a intentarlo.")), 60);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [set, width, height, top, bottom, settings, opened, ready, report]);

  /** The row where the floor of a set is seen, `share` of the way from its back to its front. */
  const floorOf = (s: SceneSet, l: StageLook, share = 0) => { const zs = s.floor.map(([, z]) => z), back = Math.min(...zs), { size, span, elevation, targetY } = l.settings; return Math.round(seenAt({ unit: span / size, tilt: elevation * Math.PI / 180, targetY, width: l.width, height: l.height }, 0, 0, back + (Math.max(...zs) - back) * share)[1]); };

  async function choose(id: string) {
    if (!id) { setLook((l) => ({ ...l, set: "" })); return; }
    const chosen = SETS.find((s) => s.id === id); if (!chosen) return; setWorking(true);
    try {
      const studio = await ready(); studio.show(chosen.make()); shown.current = id; source.current = []; setOwn(null);
      const l: StageLook = { ...wanted.current, set: id, top: chosen.sky[0], bottom: chosen.sky[1], ambient: chosen.ambient, settings: { ...wanted.current.settings, ...START.settings, size: wanted.current.width, ...chosen.settings, angle: 0 } }; l.settings.customPalette = ownColours(studio, l, 24); l.floorRow = floorOf(chosen, l);
      setLook(l); setPlace((p) => ({ ...p, x: Math.min(l.width - 10, Math.max(10, p.x)), y: Math.min(l.height - 6, floorOf(chosen, l, .55)) })); report(`${chosen.name}: ${chosen.hint.toLowerCase()}. Arrastra el dibujo para colocarlo.`);
    } finally { setWorking(false); }
  }

  async function open(files: readonly File[]) {
    if (!files.length) return; setWorking(true); report(`Abriendo ${files[0]!.name} como escenario…`);
    try {
      const studio = await ready(), got = await studio.load(files); if (!got || !alive.current) return; shown.current = "own"; source.current = [...files]; const l: StageLook = { ...wanted.current, set: "own", ambient: 100, settings: { ...START.settings } };
      if (got.pictures) {
        // Pixel art that fits is left at its size; anything else fills the frame there was.
        const [w, h] = [got.pictures.frames[0]!.width, got.pictures.frames[0]!.height], fits = w >= 160 && h >= 100 && w <= 480 && h <= 300; if (fits) { l.width = w; l.height = h; }
        l.settings = { ...forPicture(l.settings, true), size: l.width, elevation: 0, palette: "render", orphans: !fits }; l.floorRow = Math.round(l.height * .62);
      } else l.settings = { ...l.settings, size: l.width, elevation: 25, targetY: 1 };
      studio.ratio = l.height / l.width; Object.assign(l.settings, studio.whole(l.settings)); if (!got.pictures) { l.settings.palette = "custom"; l.floorRow = Math.round(l.height * .5); } l.settings.customPalette = ownColours(studio, l, 32); if (got.pictures && got.pictures.frames[0]!.width !== l.width) l.settings.palette = "custom";
      if (l.width !== look.width || l.height !== look.height) spread(l.width / look.width, l.height / look.height);
      setOwn({ name: got.name, credit: got.credit }); setLook(l); setOpened((n) => n + 1); setPlace((p) => ({ ...p, x: Math.min(l.width - 10, p.x), y: Math.round(l.floorRow + (l.height - l.floorRow) * .55) }));
      report(got.pictures ? "Fondo abierto. Marca en qué fila empieza el suelo y coloca los dibujos." : "Decorado abierto. En «Cámara» puedes girarlo y encuadrarlo.");
    } catch (error) { if (alive.current) report(error instanceof Error ? error.message : "No se pudo abrir el escenario."); } finally { if (alive.current) setWorking(false); }
  }

  const change = (patch: Partial<StageLook>) => setLook((l) => ({ ...l, ...patch, ...(patch.width ? { settings: { ...l.settings, size: patch.width } } : {}) }));
  const changeSettings = (patch: Partial<Settings>) => setLook((l) => { const changed = { ...l, settings: { ...l.settings, ...patch } }, s = SETS.find((x) => x.id === l.set); return s && ("elevation" in patch || "span" in patch || "targetY" in patch) ? { ...changed, floorRow: Math.min(l.height - 12, Math.max(4, floorOf(s, changed))) } : changed; });
  function colours(count: number) { if (tool.current && look.set) changeSettings({ palette: "custom", customPalette: ownColours(tool.current, look, count) }); }
  /** In a scene of another size, everything stays in its corner. */
  const spread = (kx: number, ky: number) => setPieces((list) => list.map((p) => ({ ...p, x: Math.round(p.x * kx), y: Math.round(p.y * ky) })));
  function resize(w: number, h: number) {
    const kx = w / look.width, ky = h / look.height; setLook((l) => { const s = SETS.find((x) => x.id === l.set), n = { ...l, width: w, height: h, floorRow: Math.round(l.floorRow * ky), settings: { ...l.settings, size: w } }; if (s) n.floorRow = floorOf(s, n); return n; });
    spread(kx, ky); setPlace((p) => ({ ...p, x: Math.round(p.x * kx), y: Math.round(p.y * ky) }));
  }

  const setLive = useCallback((drawing: Drawing, name: string, credit?: string) => setLiveDrawing({ drawing, name, credit }), []);
  const all = useMemo<Piece[]>(() => [...pieces, ...(live && !place.hidden ? [{ id: LIVE, ...live, x: place.x, y: place.y, flip: place.flip, up: place.up, solid: place.solid }] : [])], [pieces, live, place]);
  const chosen = all.find((p) => p.id === selected) ?? null;
  const edit = (id: string, patch: Partial<Pick<Piece, "x" | "y" | "flip" | "up" | "solid" | "name">>) => {
    const kept = <T extends { x: number; y: number }>(p: T): T => ({ ...p, ...patch, ...("x" in patch ? { x: Math.round(Math.min(look.width + 60, Math.max(-60, patch.x!))) } : {}), ...("y" in patch ? { y: Math.round(Math.min(look.height + 90, Math.max(4, patch.y!))) } : {}) });
    if (id === LIVE) setPlace(kept); else setPieces((list) => list.map((p) => (p.id === id ? kept(p) : p)));
  };
  /** A name for the files and the code, that no other piece has. */
  const named = (name: string) => { const id = slug(name); let free = id; while (pieces.some((p) => p.id === free) || free === LIVE) free = `${id}-${++next.current}`; return free; };
  /** Leaves the drawing in the scene as it is now, and steps aside to go on with another one. */
  function stamp() {
    if (!live) return; const id = named(live.name); setPieces((list) => [...list, { id, ...live, x: place.x, y: place.y, flip: place.flip, up: place.up, solid: place.solid }]);
    const aside = live.drawing.width + 6; setPlace((p) => ({ ...p, x: p.x + aside < look.width - 8 ? p.x + aside : Math.max(8, p.x - aside) })); setSelected(LIVE); report(`${live.name} se queda en la escena. Abre otro modelo o imagen para el siguiente.`);
  }
  function copy(id: string) { const piece = all.find((p) => p.id === id); if (!piece) return; const twin = named(piece.name); setPieces((list) => [...list, { ...piece, id: twin, x: Math.min(look.width - 8, piece.x + 14), y: piece.y + 2 }]); setSelected(twin); }
  function remove(id: string) { if (id === LIVE) setPlace((p) => ({ ...p, hidden: true })); else setPieces((list) => list.filter((p) => p.id !== id)); setSelected(LIVE); }

  const describe = (list: readonly Piece[]) => describeScene({ id: slug(own?.name ?? preset?.name ?? "escena"), name: own?.name ?? preset?.name ?? "Escena", backdrop: backdrop!, space, set: preset, angle: settings.angle, floorRow: look.floorRow, ambient: look.ambient / 100, pieces: list, fileOf: (p) => `pieces/${p.id === LIVE ? slug(p.name) : p.id}` });

  /** Everything the engine needs to show it here, with someone who walks: the model that is open, if it can, or the explorer. */
  async function play(hero: { tool: PixelStudio; settings: Settings; roles: { rest: string; walk: string } } | null): Promise<Playing> {
    if (!backdrop) throw new Error("El escenario todavía se está dibujando."); const cast = hero ? all.filter((p) => p.id !== LIVE) : all, { data, fronts } = describe(cast), files: Record<string, string> = { "background.png": toCanvas({ width: backdrop.width, height: backdrop.height, data: backdrop.final }).toDataURL() };
    if (data.glow) files[data.glow] = toCanvas({ width: backdrop.width, height: backdrop.height, data: backdrop.emissive! }).toDataURL();
    fronts.forEach((f, i) => { const { file, glow } = data.fronts[i]!; files[file] = toCanvas(f.picture).toDataURL(); if (glow) files[glow] = toCanvas(f.glow!).toDataURL(); });
    cast.forEach((p, i) => p.drawing.frames.forEach((frame, k) => { files[data.pieces[i]!.files[k]!] = toCanvas({ width: p.drawing.width, height: p.drawing.height, data: flipped(p, frame) }).toDataURL(); }));
    if (hero) return { data, files, character: walker(hero.tool, hero.settings, hero.roles) };
    const { PixelStudio: Studio } = await import("./studio"), studio = new Studio();
    try {
      const base: Settings = { ...DEFAULTS, elevation: 10, outline: "outside", palette: look.settings.palette, customPalette: look.settings.customPalette }, fitted = studio.fit(base, [0, 90, 180, 270]), unit = hasFloor(space) ? space.unit * 2.6 / PERSON : 2.6 / (look.height * .36), size = SIZES.find((n) => n >= fitted.span / unit) ?? 256;
      return { data, files, character: walker(studio, { ...base, size, targetY: fitted.targetY, span: size * unit }, { rest: "idle", walk: "walk" }) };
    } finally { studio.dispose(); }
  }

  /** The scene in a ZIP: its pictures, its code, and what the lab needs to go on with it another day. */
  async function save(): Promise<{ name: string; data: Uint8Array }> {
    if (!backdrop) throw new Error("El escenario todavía se está dibujando."); const { data, fronts } = describe(all), files: Record<string, Uint8Array> = {}, text = (s: string) => new TextEncoder().encode(s), { width: w, height: h } = backdrop;
    files["background.png"] = await png({ width: w, height: h, data: backdrop.final }); files["preview.png"] = await png(compose(backdrop, all, { seconds: 0, shadows: look.shadows, palette: paletteColors(settings), space }));
    if (data.glow) files[data.glow] = await png({ width: w, height: h, data: backdrop.emissive! });
    for (const [i, f] of fronts.entries()) { const { file, glow } = data.fronts[i]!; files[file] = await png(f.picture); if (glow) files[glow] = await png(f.glow!); }
    for (const [i, p] of all.entries()) for (const [k, frame] of p.drawing.frames.entries()) files[data.pieces[i]!.files[k]!] = await png({ width: p.drawing.width, height: p.drawing.height, data: flipped(p, frame) });
    files[`${data.id}.ts`] = text(sceneCode(data)); const credits = [own?.credit, ...all.map((p) => p.credit)].filter((c, i, list): c is string => Boolean(c) && list.indexOf(c) === i);
    if (look.set === "own") for (const file of source.current) files[`source/${file.name.split(/[\\/]/).pop()}`] = new Uint8Array(await file.arrayBuffer());
    files[PROJECT] = text(JSON.stringify({ version: 1, look, own, pieces: all.map((p, i) => ({ id: p.id === LIVE ? slug(p.name) : p.id, name: p.name, credit: p.credit, x: p.x, y: p.y, flip: p.flip, up: p.up, solid: p.solid, files: data.pieces[i]!.files, drawing: { ...p.drawing, frames: undefined } })) }, null, 1));
    files["README.txt"] = text([data.name, ...credits.map((c) => `Model: ${c}`), "", "Made with the 3D to pixels lab of Point & Click Engine.", "", "background.png   the set, without anything on it", "front-*.png      what stands in the set, so that whoever walks can go behind it", ...(data.glow ? ["*glow.png        what shines by itself, for the lamps of the game"] : []), "pieces/          what was put in the scene", "preview.png      all of it together", `${data.id}.ts      the scene for the engine`, `${PROJECT}   open this ZIP in the lab to go on with it`, "", "Every pixel is exact: enlarge it only by whole numbers and without smoothing.", credits.length ? "Check the licences of the models before publishing." : ""].join("\n"));
    return { name: `${data.id}-scene.zip`, data: zipSync(files, { level: 0 }) };
  }

  /** If it is a scene saved here, opens it. */
  async function reopen(files: readonly File[]): Promise<boolean> {
    if (files.length !== 1 || !/\.zip$/i.test(files[0]!.name)) return false; const inside = unzipSync(new Uint8Array(await files[0]!.arrayBuffer()), { filter: ({ name }) => name === PROJECT || /^(pieces|source)\//.test(name) }); if (!inside[PROJECT]) return false;
    setWorking(true);
    try {
      const saved = JSON.parse(strFromU8(inside[PROJECT])) as { version: number; look: StageLook; own: { name: string; credit?: string } | null; pieces: (Omit<Piece, "drawing"> & { files: string[]; drawing: Omit<Drawing, "frames"> })[] }; if (saved.version !== 1) throw new Error("La escena se guardó con una versión distinta del taller.");
      const studio = await ready(), list: Piece[] = [], kept: StageLook = { ...START, ...saved.look, settings: { ...START.settings, ...saved.look.settings } };
      for (const { files: names, drawing, ...rest } of saved.pieces) { const frames: Uint8ClampedArray[] = []; for (const name of names) if (inside[name]) frames.push(flipped({ ...rest, drawing }, (await pixelsOf(inside[name]!)).data)); if (frames.length) list.push({ ...rest, drawing: { ...drawing, frames } }); }
      const given = Object.entries(inside).filter(([name]) => name.startsWith("source/")).map(([name, data]) => new File([data as BlobPart], name.slice(7))); if (kept.set === "own") { await studio.load(given); shown.current = "own"; source.current = given; } else if (!SETS.some((s) => s.id === kept.set)) throw new Error("La escena usa un escenario que ya no existe.");
      if (!alive.current) return true; setOwn(saved.own); setPieces(list); setPlace((p) => ({ ...p, hidden: true })); setSelected(list.at(-1)?.id ?? LIVE); setLook(kept); setOpened((n) => n + 1); report(`Escena abierta, con ${list.length} ${list.length === 1 ? "dibujo" : "dibujos"}. Para añadir otro, abre un modelo o una imagen.`);
    } catch (error) { report(error instanceof Error ? error.message : "No se pudo abrir la escena."); } finally { if (alive.current) setWorking(false); } return true;
  }

  return {
    look, preset, own, backdrop: set ? backdrop : null, space, smooth, pieces: all, live, place, selected, chosen, working, on: Boolean(set),
    choose, open, reopen, change, changeSettings, resize, colours, setLive, select: setSelected, edit, stamp, copy, remove, showLive: () => { setPlace((p) => ({ ...p, hidden: false })); setSelected(LIVE); }, play, save,
    /** How tall a person is here, in pixels, if the set says so. */
    person: preset ? Math.round(PERSON / (settings.span / width)) : null,
  };
}
export type Stage = ReturnType<typeof useStage>;

/** Its pixels as they are seen: turned around, if they are. Twice, as they were. */
function flipped({ flip, drawing: { width, height } }: { flip: boolean; drawing: { width: number; height: number } }, data: Uint8ClampedArray): Uint8ClampedArray {
  if (!flip) return data; const out = new Uint8ClampedArray(data.length), from = new Uint32Array(data.buffer, data.byteOffset, width * height), to = new Uint32Array(out.buffer);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) to[y * width + x] = from[y * width + width - 1 - x]!; return out;
}
