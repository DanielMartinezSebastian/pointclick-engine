import type { FocusRadii, GameVec2, SceneCameraFollow, ScenePlane, SceneSprite } from "../types";
import { evaluateCondition, type ConditionContext } from "../narrative/conditions";

/** Profundidad minima de un plano: a -1 no se moveria en pantalla (estaria en el infinito). */
export const PLANE_MIN_DEPTH = -0.95;
/** Foco automatico por unidad de `depth`, en px a 1080p, con el foco por capas activo. */
export const PLANE_FOCUS_PER_DEPTH = 6;
/** Suavizado por defecto del seguimiento de camara, en segundos. */
export const DEFAULT_FOLLOW_SMOOTHING = 0.35;

/** Planos cuyo `when` se cumple en `ctx` (sin `when`, siempre), en el orden del array. */
export function visiblePlanes(planes: readonly ScenePlane[] | undefined, ctx: ConditionContext): ScenePlane[] {
  return (planes ?? []).filter((plane) => evaluateCondition(plane.when, ctx));
}

/** Sprites de escena cuyo `when` se cumple en `ctx` (sin `when`, siempre), en el orden del array. */
export function visibleSprites(sprites: readonly SceneSprite[] | undefined, ctx: ConditionContext): SceneSprite[] {
  return (sprites ?? []).filter((sprite) => evaluateCondition(sprite.when, ctx));
}

/**
 * Desplazamiento de un plano respecto al fondo, en unidades de la vista (derecha, arriba), cuando
 * la camara se ha desplazado `cameraOffset` (mismas unidades). El fondo (depth 0) se mueve como el
 * mundo; un plano se desplaza ademas:
 *
 *   d     = max(depth, PLANE_MIN_DEPTH)
 *   shift = (-cameraOffset.x * d, -cameraOffset.y * d)
 *
 * En pantalla, el plano se mueve `1 + d` veces lo que el fondo: uno de detras (d < 0) menos y uno
 * de delante (d > 0) mas. Es el parallax de una camara ortografica que se traslada (ADR-0014).
 * Lo que pertenece a un plano (hotspots, zonas, items) se desplaza igual.
 */
export function planeParallaxShift(depth: number, cameraOffset: GameVec2): GameVec2 {
  const d = Math.max(PLANE_MIN_DEPTH, depth);
  return [-cameraOffset[0] * d || 0, -cameraOffset[1] * d || 0];
}

/**
 * Si el plano tapa a un personaje o item con los pies en `feetZ`: con `baseZ`, cuando esta detras
 * de la linea de suelo del plano (feetZ < baseZ); sin `baseZ`, cuando el plano esta delante del
 * fondo (depth > 0).
 */
export function planeOccludes(plane: ScenePlane, feetZ: number): boolean {
  return plane.baseZ !== undefined ? feetZ < plane.baseZ : plane.depth > 0;
}

/**
 * Clave de pintado en el mismo eje que la z de los pies (de lejos a cerca): `baseZ`; sin ella, -∞
 * detras del fondo (depth <= 0) y +∞ delante. Un actor con los pies en z se pinta despues de los
 * planos con clave <= z, y antes de los demas (`planeOccludes`).
 */
export function planePaintKey(plane: ScenePlane): number {
  if (plane.baseZ !== undefined) return plane.baseZ;
  return plane.depth > 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
}

/**
 * Radio de foco de un plano, en px a 1080p. Sin foco por capas (`focus` null), 0. Con el, el radio
 * de su grupo (`foreground` si depth > 0, si no `background`), mas `PLANE_FOCUS_PER_DEPTH * |depth|`
 * y la correccion `plane.focus`; nunca negativo. Asi convive con `act.focus`, que anima los radios.
 */
export function planeFocusRadius(
  plane: ScenePlane,
  focus: Required<Pick<FocusRadii, "background" | "foreground">> | null,
): number {
  if (!focus) return 0;
  const base = plane.depth > 0 ? focus.foreground : focus.background;
  return Math.max(0, base + PLANE_FOCUS_PER_DEPTH * Math.abs(plane.depth) + (plane.focus ?? 0));
}

const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));

/**
 * Hacia donde quiere ir la camara: el jugador, en unidades de la vista respecto al centro
 * (`playerView`), limitado a ±`follow.x` y ±`follow.y`.
 */
export function followTarget(follow: SceneCameraFollow, playerView: GameVec2, limits?: GameVec2): GameVec2 {
  const [lx, ly] = limits ?? [Math.max(0, follow.x ?? 0), Math.max(0, follow.y ?? 0)];
  return [clamp(playerView[0], lx), clamp(playerView[1], ly)];
}

/**
 * Un paso del suavizado exponencial hacia `target`: k = 1 - exp(-dt / smoothing) (smoothing en
 * segundos; 0 llega de golpe). Puro.
 */
export function followStep(current: GameVec2, target: GameVec2, dtMs: number, smoothing = DEFAULT_FOLLOW_SMOOTHING): GameVec2 {
  const k = smoothing > 0 ? 1 - Math.exp(-Math.max(0, dtMs) / 1000 / smoothing) : 1;
  return [current[0] + (target[0] - current[0]) * k, current[1] + (target[1] - current[1]) * k];
}

/**
 * Alto visible para que la camara pueda desplazarse sin enseñar los bordes del fondo: el fondo
 * mide `viewHeight` de alto y `viewHeight * backgroundAspect` de ancho; con el seguimiento la vista
 * se acerca lo justo (`min(alto - 2y, (ancho - 2x) / viewAspect)`). Sin seguimiento, `viewHeight`.
 */
export function followViewHeight(
  viewHeight: number,
  backgroundAspect: number,
  viewAspect: number,
  follow: SceneCameraFollow | undefined,
): number {
  if (!follow) return viewHeight;
  const x = Math.max(0, follow.x ?? 0);
  const y = Math.max(0, follow.y ?? 0);
  return Math.min(viewHeight, viewHeight - 2 * y, (viewHeight * backgroundAspect - 2 * x) / Math.max(0.01, viewAspect));
}

/** Lo que la camara puede recorrer sin enseñar los bordes del fondo, a cada lado (x, y). */
function followRoom(viewHeight: number, backgroundAspect: number, viewAspect: number, follow: SceneCameraFollow): GameVec2 {
  const h = followViewHeight(viewHeight, backgroundAspect, viewAspect, follow);
  const w = h * Math.max(0.01, viewAspect);
  return [Math.max(0, (viewHeight * backgroundAspect - w) / 2), Math.max(0, (viewHeight - h) / 2)];
}

/**
 * Topes del seguimiento para la pantalla actual. Con la proporcion del fondo son los de
 * `follow` (el margen del parallax). En una pantalla mas estrecha (movil en vertical) o mas
 * ancha, la vista no cubre todo el fondo: se suma lo que la pantalla deja recorrer de mas,
 * para que la camara siga al jugador por toda la escena.
 */
export function followLimits(
  viewHeight: number,
  backgroundAspect: number,
  viewAspect: number,
  follow: SceneCameraFollow,
): GameVec2 {
  const room = followRoom(viewHeight, backgroundAspect, viewAspect, follow);
  const reference = followRoom(viewHeight, backgroundAspect, backgroundAspect, follow);
  return [
    Math.max(0, follow.x ?? 0) + Math.max(0, room[0] - reference[0]),
    Math.max(0, follow.y ?? 0) + Math.max(0, room[1] - reference[1]),
  ];
}

/**
 * Parte del desplazamiento de la camara que mueve los planos segun su `depth` (el parallax):
 * la que cabe en ±`follow`. Lo que pase de ahi (pantallas que no ven todo el fondo) es un
 * barrido plano: todo se mueve junto y las capas no se descuadran.
 */
export function followParallaxOffset(follow: SceneCameraFollow, offset: GameVec2): GameVec2 {
  return followTarget(follow, offset);
}

/** Si `point` cae dentro del polígono (regla par-impar). Coordenadas normalizadas del encuadre. */
export function pointInPolygon(point: GameVec2, polygon: readonly GameVec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;
    if (yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
