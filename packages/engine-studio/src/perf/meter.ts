// Measures what the game takes to draw, as `r3f-perf` and `stats-gl` do: the clock of each frame, what Three.js counts (`renderer.info`) and the stopwatch of the graphics card. It only works while somebody is looking.
import { addAfterEffect, addEffect } from "@react-three/fiber";
import type { Scene, Texture, WebGLRenderer } from "three";
import { getStudioOverrides, setStudioOverrides, type StudioOverrides } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { done, failed, type Result } from "../result";
import { costOf, figuresOf, type Figures, type FrameSample } from "./figures";

/** `EXT_disjoint_timer_query_webgl2`. Safari and some phones do not have it. */
interface Stopwatch { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }
export interface Memory { textures: number; textureMb: number; geometries: number; programs: number; /** Of the page; only Chrome tells. */ heapMb: number | null }
export interface Report extends Figures { memory: Memory; canvas: { width: number; height: number }; card: string }
export type CostLayer = Exclude<keyof StudioOverrides, "quality" | "time">;
export interface Costs { whole: Figures; layers: { layer: CostLayer; cpu: number; gpu: number | null }[] }

const KEPT = 600, LAYERS: readonly CostLayer[] = ["lights", "shadows", "atmosphere", "sky", "weather", "particles", "cameraEffects"];
const wait = (ms: number) => new Promise<void>((ready) => setTimeout(ready, ms));

let watched: { gl: WebGLRenderer; scene: Scene } | null = null, watchers = 0, stop: (() => void) | null = null, measuring = false;
const samples: FrameSample[] = [];

/** Which game is measured. The part of the studio inside the canvas says it. */
export function setMeasured(gl: WebGLRenderer | null, scene?: Scene): void { const was = stop !== null; stop?.(); stop = null; samples.length = 0; watched = gl && scene ? { gl, scene } : null; if (was || watchers) begin(); }

function begin() {
  if (!watched || stop) return;
  const { gl } = watched, context = gl.getContext() as WebGL2RenderingContext, watch = context.getExtension("EXT_disjoint_timer_query_webgl2") as Stopwatch | null;
  const draw = gl.render, waiting: { query: WebGLQuery; sample: FrameSample }[] = [];
  let now: FrameSample | null = null, started = 0, last = 0, running: WebGLQuery | null = null, inside = 0;
  // The counters of Three.js begin again with each picture, and a frame can take several.
  gl.render = function (this: WebGLRenderer, ...args: Parameters<WebGLRenderer["render"]>) {
    inside++; try { draw.apply(gl, args); } finally { inside--; }
    if (now && !inside) { now.calls += gl.info.render.calls; now.triangles += gl.info.render.triangles; now.passes++; }
  };
  /** What the card tells comes some frames later. */
  const collect = () => {
    if (!watch) return; const broken = context.getParameter(watch.GPU_DISJOINT_EXT) as boolean;
    while (waiting.length && context.getQueryParameter(waiting[0]!.query, context.QUERY_RESULT_AVAILABLE)) { const { query, sample } = waiting.shift()!; if (!broken) sample.gpu = (context.getQueryParameter(query, context.QUERY_RESULT) as number) / 1e6; context.deleteQuery(query); }
  };
  const offBefore = addEffect(() => {
    started = performance.now(); collect(); now = { interval: last ? started - last : 0, cpu: 0, gpu: null, calls: 0, triangles: 0, passes: 0 }; last = started;
    if (watch && waiting.length < 8) { running = context.createQuery(); if (running) context.beginQuery(watch.TIME_ELAPSED_EXT, running); }
  });
  const offAfter = addAfterEffect(() => {
    if (running && watch) { context.endQuery(watch.TIME_ELAPSED_EXT); if (now) waiting.push({ query: running, sample: now }); running = null; }
    if (!now) return; now.cpu = performance.now() - started;
    // The first one, and those after a pause or with the page out of sight, say nothing.
    if (now.interval > 0 && now.interval < 1000 && now.passes) { samples.push(now); if (samples.length > KEPT) samples.shift(); } now = null;
  });
  stop = () => { offBefore(); offAfter(); if (running && watch) context.endQuery(watch.TIME_ELAPSED_EXT); if (running) context.deleteQuery(running); waiting.forEach(({ query }) => context.deleteQuery(query)); gl.render = draw; };
}

/** Measures while it is held. Returns how to let go. */
export function watchPerformance(): () => void {
  watchers++; begin(); let held = true;
  return () => { if (!held) return; held = false; if (--watchers) return; stop?.(); stop = null; samples.length = 0; };
}
/** The last frames, the newest at the end. */
export const recentFrames = (count = KEPT): readonly FrameSample[] => samples.slice(-count);

function texturesOf(scene: Scene): Set<Texture> {
  const found = new Set<Texture>(), take = (value: unknown) => { if ((value as Texture | null)?.isTexture) found.add(value as Texture); };
  scene.traverse((node) => { const { material } = node as unknown as { material?: object | object[] }; for (const one of [material ?? []].flat()) { Object.values(one).forEach(take); Object.values((one as { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {}).forEach(({ value }) => take(value)); } });
  return found;
}
function memoryOf({ gl, scene }: { gl: WebGLRenderer; scene: Scene }): Memory {
  let bytes = 0; for (const { image, generateMipmaps } of texturesOf(scene)) { const { width = 0, height = 0 } = (image ?? {}) as { width?: number; height?: number }; bytes += width * height * 4 * (generateMipmaps ? 4 / 3 : 1); }
  const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
  return { textures: gl.info.memory.textures, textureMb: Math.round(bytes / 104857.6) / 10, geometries: gl.info.memory.geometries, programs: gl.info.programs?.length ?? 0, heapMb: heap ? Math.round(heap / 1048576) : null };
}
function cardOf(gl: WebGLRenderer): string {
  const context = gl.getContext(), info = context.getExtension("WEBGL_debug_renderer_info"); return String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER) ?? "");
}
/** What can be said of the last frames; `null`, there are none yet. */
export function report(frames: readonly FrameSample[] = recentFrames(180)): Report | null {
  const figures = figuresOf(frames); if (!figures || !watched) return null;
  const { width, height } = watched.gl.domElement; return { ...figures, memory: memoryOf(watched), canvas: { width, height }, card: cardOf(watched.gl) };
}

const nothing = () => failed("nothing-to-measure", "The game is not being drawn.", "It may be paused, or the page out of sight.");
async function sampled(seconds: number): Promise<FrameSample[]> { samples.length = 0; await wait(seconds * 1000); return [...samples]; }
async function alone<T>(what: () => Promise<Result<T>>): Promise<Result<T>> {
  if (measuring) return failed("busy", "Something is already being measured.", "Wait for its answer.");
  measuring = true; const leave = watchPerformance(); try { return await what(); } finally { measuring = false; leave(); }
}

/** Measures for some seconds. */
export const measure = (seconds = 3): Promise<Result<Report>> => alone(async () => { const made = report(await sampled(Math.min(60, Math.max(0.5, seconds)))); return made ? done(made) : nothing(); });

/** What each layer of the picture costs: it is taken away for a moment, and compared with the whole. Afterwards everything is as it was. */
export const measureLayers = (tell: (layer: CostLayer) => void = () => {}, seconds = 1): Promise<Result<Costs>> => alone(async () => {
  const before = { ...getStudioOverrides() }, seen = LAYERS.filter((layer) => before[layer] !== false), layers: Costs["layers"] = [], now = async () => { await wait(350); return figuresOf(await sampled(seconds)); };
  let whole = await now(); if (!whole) return nothing(); const first = whole;
  try {
    for (const layer of seen) {
      tell(layer); setStudioOverrides({ [layer]: false }); const without = await now(); setStudioOverrides({ [layer]: before[layer] }); const after: Figures | null = await now(); if (!without || !after) return nothing();
      // Compared with what there was just before and just after: a computer gets hot, and it is not the fault of the layer.
      const around = { cpu: { usual: (whole.cpu.usual + after.cpu.usual) / 2, high: 0 }, gpu: whole.gpu && after.gpu ? { usual: (whole.gpu.usual + after.gpu.usual) / 2, high: 0 } : null };
      layers.push({ layer, ...costOf(around, without) }); whole = after;
    }
  } finally { setStudioOverrides(before); }
  return done({ whole: first, layers: layers.sort((a, b) => (b.gpu ?? b.cpu) - (a.gpu ?? a.cpu)) });
});
