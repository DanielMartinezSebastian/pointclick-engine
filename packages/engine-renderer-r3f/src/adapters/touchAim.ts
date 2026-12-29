/**
 * La puntería de un dedo: tapa lo que toca y no acierta en algo pequeño. Un toque que cae cerca de una cosa cuenta como en ella.
 * Con ratón no hay ayuda: el puntero ya dice lo que hay debajo.
 */

/** Lo que debería medir, a lo ancho y a lo alto, algo que se toca con el dedo (px CSS). A lo que no llega se le añade alrededor. */
export const TOUCH_TARGET_PX = 72;
/** Lo más que se añade a cada lado. A lo que ya es grande, nada: junto a ello se quiere tocar el suelo. */
const MOST_PX = 24;

export interface AimRect { left: number; top: number; right: number; bottom: number }

/** Un punto dentro del rectángulo, cerca del borde por donde se entra. */
const inside = (value: number, from: number, to: number) => { const margin = Math.min(2, (to - from) / 2); return Math.max(from + margin, Math.min(to - margin, value)); };

/**
 * A qué se apuntaba: lo que está justo debajo (el primero de la lista) o, si no hay nada, lo más cercano de lo que queda a mano. Cuanto más
 * pequeño, más margen (`TOUCH_TARGET_PX`). `at` es el punto corregido, ya dentro de ello. `null`, si no hay nada cerca. Pura.
 */
export function aimAt([x, y]: readonly [number, number], rects: readonly AimRect[], size = TOUCH_TARGET_PX): { index: number; at: [number, number] } | null {
  /** Lo que queda fuera, respecto a lo que se perdona: a partir de 1, no se apuntaba ahí. */
  const miss = (distance: number, length: number) => (distance === 0 ? 0 : distance / Math.max(0.001, Math.min(MOST_PX, (size - length) / 2)));
  let best = -1, least = Number.POSITIVE_INFINITY;
  for (const [index, rect] of rects.entries()) {
    const dx = Math.max(rect.left - x, 0, x - rect.right), dy = Math.max(rect.top - y, 0, y - rect.bottom), away = Math.hypot(dx, dy);
    if (away === 0) return { index, at: [x, y] };
    if (away < least && Math.hypot(miss(dx, rect.right - rect.left), miss(dy, rect.bottom - rect.top)) < 1) { least = away; best = index; }
  }
  const rect = rects[best];
  return rect ? { index: best, at: [inside(x, rect.left, rect.right), inside(y, rect.top, rect.bottom)] } : null;
}

export type TouchAim = (x: number, y: number, target: EventTarget | null) => { x: number; y: number } | null;
const sceneAims = new Set<TouchAim>();
/** Cada visor montado dice qué hay en su escena, y solo contesta por su lienzo. */
export function setSceneAim(aim: TouchAim): () => void {
  sceneAims.add(aim);
  return () => { sceneAims.delete(aim); };
}
/** A qué cosa de la escena apunta un dedo en (x, y) de la ventana: el punto corregido, o `null` si no hay ninguna cerca. */
export const aimAtScene: TouchAim = (x, y, target) => { for (const aim of sceneAims) { const hit = aim(x, y, target); if (hit) return hit; } return null; };
