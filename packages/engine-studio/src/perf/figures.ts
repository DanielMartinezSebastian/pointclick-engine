// From what each frame took to what can be said of them. Pure.

/** A frame: milliseconds since the one before, those of the processor (what moves and what is sent to be drawn), and those of the graphics card, if it tells. */
export interface FrameSample { interval: number; cpu: number; gpu: number | null; calls: number; triangles: number; passes: number }
export interface Figures {
  frames: number; seconds: number;
  fps: number;
  /** The frames per second of the worst hundredth: what is felt as a stutter. */
  low: number;
  /** Frames that took more than twice the usual. */
  stutters: number;
  /** Milliseconds: the usual one (the median), and the one that only 5 % go beyond. */
  cpu: { usual: number; high: number };
  gpu: { usual: number; high: number } | null;
  /** How much of the time of a frame, at 60 per second, the slower of the two takes: 1 is all of it. */
  load: number;
  calls: number; triangles: number; passes: number;
}

export const BUDGET_MS = 1000 / 60;
const round = (n: number, places = 2) => { const k = 10 ** places; return Math.round(n * k) / k; };
/** The value that a share of them do not go beyond. */
export function percentile(values: readonly number[], share: number): number {
  if (!values.length) return 0; const list = [...values].sort((a, b) => a - b); return list[Math.min(list.length - 1, Math.floor(list.length * share))]!;
}
const spread = (values: readonly number[]) => ({ usual: round(percentile(values, 0.5)), high: round(percentile(values, 0.95)) });

export function figuresOf(samples: readonly FrameSample[]): Figures | null {
  if (!samples.length) return null;
  const intervals = samples.map(({ interval }) => interval), total = intervals.reduce((sum, n) => sum + n, 0), usual = percentile(intervals, 0.5), told = samples.flatMap(({ gpu }) => (gpu === null ? [] : [gpu])), cpu = spread(samples.map((s) => s.cpu)), gpu = told.length ? spread(told) : null;
  const middle = (key: "calls" | "triangles" | "passes") => Math.round(percentile(samples.map((s) => s[key]), 0.5));
  return {
    frames: samples.length, seconds: round(total / 1000), fps: round((samples.length * 1000) / total, 1), low: round(1000 / percentile(intervals, 0.99), 1), stutters: intervals.filter((n) => n > usual * 2).length,
    cpu, gpu, load: round(Math.max(cpu.usual, gpu?.usual ?? 0) / BUDGET_MS), calls: middle("calls"), triangles: middle("triangles"), passes: middle("passes"),
  };
}

/** What a layer costs: what is saved without it. Less than `noise` cannot be told from nothing. */
export function costOf(whole: Pick<Figures, "cpu" | "gpu">, without: Pick<Figures, "cpu" | "gpu">, noise = 0.05): { cpu: number; gpu: number | null } {
  const saved = (a: number, b: number) => { const n = round(a - b); return n < noise ? 0 : n; };
  return { cpu: saved(whole.cpu.usual, without.cpu.usual), gpu: whole.gpu && without.gpu ? saved(whole.gpu.usual, without.gpu.usual) : null };
}
