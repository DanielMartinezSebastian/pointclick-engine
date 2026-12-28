/** El mando, sin React ni DOM: qué se acaba de pulsar, hacia dónde va la palanca y qué hay en esa dirección. */

export type PadDirection = "up" | "down" | "left" | "right";
export type PadPress = PadDirection | "confirm" | "back" | "menu";
/** Lo que se lee de un `Gamepad` del navegador. */
export interface PadReading {
  axes: readonly number[];
  buttons: readonly { pressed: boolean }[];
}
export interface PadState {
  /** Lo que está pulsado y cuándo toca repetirlo (solo las direcciones). */
  held: Partial<Record<PadPress, number>>;
}

/** Botones del reparto estándar del navegador (`mapping: "standard"`). */
const BUTTONS: readonly (readonly [PadPress, number])[] = [["confirm", 0], ["back", 1], ["menu", 9], ["up", 12], ["down", 13], ["left", 14], ["right", 15]];
/** El de «qué se puede tocar»: el de arriba (Y, triángulo). */
const REVEAL_BUTTON = 3;
const DEADZONE = 0.25, PUSHED = 0.6;
const REPEAT_AFTER_MS = 400, REPEAT_EVERY_MS = 140;

/** La palanca izquierda, sin su holgura del centro y a cero justo fuera de ella. */
export function padStick(pad: PadReading | null): { active: boolean; x: number; z: number } {
  const x = pad?.axes[0] ?? 0, z = pad?.axes[1] ?? 0, length = Math.hypot(x, z);
  if (length < DEADZONE) return { active: false, x: 0, z: 0 };
  const scale = Math.min(1, (length - DEADZONE) / (1 - DEADZONE)) / length;
  return { active: true, x: x * scale, z: z * scale };
}

export const padReveals = (pad: PadReading | null) => pad?.buttons[REVEAL_BUTTON]?.pressed === true;

/** Lo que se acaba de pulsar. Una dirección mantenida se repite; con `stick`, la palanca también cuenta como dirección. */
export function padPresses(state: PadState, pad: PadReading | null, now: number, stick: boolean): PadPress[] {
  const down = new Set<PadPress>();
  for (const [press, index] of BUTTONS) if (pad?.buttons[index]?.pressed) down.add(press);
  const x = pad?.axes[0] ?? 0, y = pad?.axes[1] ?? 0;
  if (stick && Math.max(Math.abs(x), Math.abs(y)) > PUSHED) down.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up");
  const out: PadPress[] = [];
  for (const press of [...BUTTONS.map(([p]) => p)]) {
    const due = state.held[press];
    if (!down.has(press)) delete state.held[press];
    else if (due === undefined) { out.push(press); state.held[press] = now + REPEAT_AFTER_MS; }
    else if (now >= due && press !== "confirm" && press !== "back" && press !== "menu") { out.push(press); state.held[press] = now + REPEAT_EVERY_MS; }
  }
  return out;
}

export interface PadTarget { x: number; y: number }

/** Lo más cercano a `from` en una dirección; lo que se aparta del eje cuenta doble. `-1` si no hay nada hacia ahí. */
export function nearestTowards(from: PadTarget, targets: readonly PadTarget[], direction: PadDirection): number {
  const sideways = direction === "left" || direction === "right", sign = direction === "right" || direction === "down" ? 1 : -1;
  let best = -1, least = Number.POSITIVE_INFINITY;
  targets.forEach((target, index) => {
    const dx = target.x - from.x, dy = target.y - from.y, ahead = (sideways ? dx : dy) * sign, aside = Math.abs(sideways ? dy : dx);
    if (ahead <= 1) return;
    const cost = ahead + aside * 2;
    if (cost < least) { least = cost; best = index; }
  });
  return best;
}
