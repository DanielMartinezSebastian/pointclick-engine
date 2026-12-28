import type { CSSProperties } from "react";

/** Lo que comparten los personajes de la página: las tiras de dibujos del juego, el suelo y cómo se anda por él. */
export const ART = "/assets/landing/bass";
export type Pt = readonly [number, number];

/** Fotogramas de cada tira: oeste, este y quieto (frente, oeste, este). */
export const FOSTER = { id: "foster", w: 64, h: 56, steps: 10, count: 23, still: [20, 21, 22] } as const;
export const JOEY = { id: "joey", w: 32, h: 28, steps: 8, count: 17, still: [16, 0, 8] } as const;
export type Actor = typeof FOSTER | typeof JOEY;
export const FPS = 12.5, SPEED = 46;
/** El tramo de pasarela de la primera sala por el que se anda. */
export const WALK = { left: 24, right: 182, back: 74, front: 86, gap: 34 };

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** El estilo de una tira de dibujos, en tantos por ciento de una sala de 320 x 192. */
export const sheet = (actor: Actor, frame = actor.still[0]): CSSProperties => ({
  width: `${(actor.w / 320) * 100}%`, height: `${(actor.h / 192) * 100}%`, backgroundImage: `url(${ART}/${actor.id}.webp)`,
  backgroundSize: `${actor.count * 100}% 100%`, backgroundPositionX: `${(frame / (actor.count - 1)) * 100}%`,
});
/** Pone a un personaje con los pies en (x, y), dibujando ese fotograma. */
export const place = (el: HTMLElement, actor: Actor, x: number, y: number, frame: number) => {
  el.style.left = `${((x - actor.w / 2) / 320) * 100}%`;
  el.style.top = `${((y - actor.h) / 192) * 100}%`;
  el.style.backgroundPositionX = `${(frame / (actor.count - 1)) * 100}%`;
};

const inside = (poly: readonly Pt[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

const CELL = 4, COLS = 80, ROWS = 48;
/** El suelo por donde se anda: un polígono de la sala, con una rejilla para buscar caminos (A*) y un paso final que los endereza. */
export class Floor {
  private ok = new Uint8Array(COLS * ROWS);
  constructor(readonly outline: readonly Pt[]) {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.ok[r * COLS + c] = inside(outline, c * CELL + CELL / 2, r * CELL + CELL / 2) ? 1 : 0;
  }
  has = (x: number, y: number) => inside(this.outline, x, y);
  /** El punto del suelo más cercano a (x, y): un clic fuera del suelo lleva al borde. */
  snap(x: number, y: number): Pt {
    if (this.has(x, y)) return [x, y];
    let best: Pt = [x, y], far = Infinity;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!this.ok[r * COLS + c]) continue;
      const px = c * CELL + CELL / 2, py = r * CELL + CELL / 2, d = (px - x) ** 2 + (py - y) ** 2;
      if (d < far) { far = d; best = [px, py]; }
    }
    return best;
  }
  private clear(a: Pt, b: Pt) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    for (let i = 1; i <= n; i++) if (!this.has(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
    return true;
  }
  /** Los puntos por los que pasar para llegar de `from` a `to` sin salirse del suelo. */
  path(from: Pt, to: Pt): Pt[] {
    const goal = this.snap(to[0], to[1]);
    if (this.clear(from, goal)) return [goal];
    const cell = ([x, y]: Pt) => clamp(Math.floor(y / CELL), 0, ROWS - 1) * COLS + clamp(Math.floor(x / CELL), 0, COLS - 1);
    const start = cell(this.snap(from[0], from[1])), end = cell(goal);
    const cost = new Float32Array(COLS * ROWS).fill(Infinity), back = new Int32Array(COLS * ROWS).fill(-1), open: [number, number][] = [[0, start]];
    cost[start] = 0;
    const h = (i: number) => Math.hypot((i % COLS) - (end % COLS), Math.floor(i / COLS) - Math.floor(end / COLS));
    while (open.length) {
      let m = 0;
      for (let i = 1; i < open.length; i++) if (open[i]![0] < open[m]![0]) m = i;
      const [, at] = open.splice(m, 1)[0]!;
      if (at === end) break;
      const c = at % COLS, r = Math.floor(at / COLS);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc, nr = r + dr;
        if ((!dc && !dr) || nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || !this.ok[nr * COLS + nc]) continue;
        const next = nr * COLS + nc, g = cost[at]! + (dc && dr ? 1.41 : 1);
        if (g < cost[next]!) { cost[next] = g; back[next] = at; open.push([g + h(next), next]); }
      }
    }
    const cells: Pt[] = [];
    for (let at = end; at !== -1 && at !== start; at = back[at]!) cells.unshift([(at % COLS) * CELL + CELL / 2, Math.floor(at / COLS) * CELL + CELL / 2]);
    // Se tira de la cuerda: de cada punto, al más lejano que se ve en línea recta.
    const out: Pt[] = [];
    let from_: Pt = from;
    for (let i = 0; i < cells.length; ) {
      let j = cells.length - 1;
      while (j > i && !this.clear(from_, cells[j]!)) j--;
      out.push(cells[j]!); from_ = cells[j]!; i = j + 1;
    }
    out[out.length - 1] = goal;
    return out;
  }
  /** Un punto cualquiera del suelo, con los pies entre esas alturas. */
  random(y0 = 0, y1 = 192): Pt {
    for (let i = 0; i < 60; i++) { const x = 4 + Math.random() * 312, y = y0 + Math.random() * (y1 - y0); if (this.has(x, y)) return [x, y]; }
    return this.snap(160, (y0 + y1) / 2);
  }
}

/** Quien anda: sigue una lista de puntos a velocidad fija y sabe qué dibujo toca en cada instante. */
export class Walker {
  path: Pt[] = [];
  facing = 1;
  moving = false;
  constructor(public x: number, public y: number, public actor: Actor = FOSTER, public speed = SPEED) {}
  go(path: Pt[]) { this.path = path; }
  stop() { this.path = []; }
  update(dt: number) {
    let left = this.speed * dt;
    this.moving = this.path.length > 0;
    while (this.path.length && left > 0) {
      const [tx, ty] = this.path[0]!, dx = tx - this.x, dy = ty - this.y, far = Math.hypot(dx, dy * 2);
      if (Math.abs(dx) > 0.6) this.facing = Math.sign(dx);
      if (far <= left) { this.x = tx; this.y = ty; this.path.shift(); left -= far; } else { this.x += (dx / far) * left; this.y += (dy / far) * left; left = 0; }
    }
  }
  /** El fotograma: el paso que toca, o quieto mirando a `look` (-1 oeste, 0 frente, 1 este). */
  frame(time: number, look = this.facing) {
    const { actor } = this, beat = Math.floor(time * FPS);
    return this.moving ? (this.facing > 0 ? actor.steps : 0) + (beat % actor.steps) : actor.still[look === 0 ? 0 : look > 0 ? 2 : 1]!;
  }
}

/** Dónde queda un tanto por ciento de una sala de 320 x 192 que se dibuja sobre `box`. */
export const toRoom = (e: { clientX: number; clientY: number }, box: DOMRect): Pt => [((e.clientX - box.left) / box.width) * 320, ((e.clientY - box.top) / box.height) * 192];

/** Un bucle de fotogramas que se para cuando lo que se anima no se ve. */
export function loop(el: Element, tick: (dt: number, time: number) => void) {
  let raf = 0, last = performance.now(), time = 0, seen = true;
  const run = (now: number) => {
    raf = requestAnimationFrame(run);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!seen) return;
    time += dt;
    tick(dt, time);
  };
  raf = requestAnimationFrame(run);
  const watcher = new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; });
  watcher.observe(el);
  return () => { cancelAnimationFrame(raf); watcher.disconnect(); };
}

/** Quien acompaña se para a `gap` de quien lidera y echa a rodar cuando se queda atrás. */
export function follow(pal: Walker, lead: Walker, gap: number, [lo, hi]: Pt) {
  const near = lead.x + (pal.x > lead.x ? gap : -gap), want = clamp(near < lo ? lead.x + gap : near, lo, hi), away = want - pal.x;
  if (Math.abs(away) > (pal.moving ? 1 : 8)) pal.go([[want, lead.y + 3]]); else pal.stop();
}
