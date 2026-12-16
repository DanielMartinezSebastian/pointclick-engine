/**
 * Joystick flotante (movil): una pulsacion larga sobre el juego hace aparecer un joystick bajo
 * el dedo, por si el jugador no recuerda donde esta el fijo. Decisiones puras, sin DOM.
 *
 * Un toque corto o un arrastre siguen siendo lo de siempre (andar, hotspots, soltar items):
 * el joystick solo sale si el dedo se queda quieto `holdMs` sin moverse mas de `slopPx`.
 */
export const FLOATING_JOYSTICK = {
  holdMs: 350,
  slopPx: 12,
  /** Radio del recorrido del mando, en px: a esa distancia el eje vale 1. */
  radiusPx: 56,
  /** Por debajo de esta fraccion del radio no hay movimiento (zona muerta). */
  deadZone: 0.12,
} as const;

/** El dedo se ha movido lo bastante para que sea un arrastre y no una pulsacion larga. */
export function exceedsSlop(dx: number, dy: number, slopPx: number = FLOATING_JOYSTICK.slopPx): boolean {
  return dx * dx + dy * dy > slopPx * slopPx;
}

export interface FloatingAxes {
  /** -1 izquierda .. 1 derecha. */
  x: number;
  /** -1 norte (arriba en pantalla, lejos) .. 1 sur (abajo, cerca). */
  z: number;
  /** Posicion del mando respecto al centro, en px (limitada al radio). */
  knob: [number, number];
  active: boolean;
}

/** Ejes del joystick a partir del desplazamiento del dedo desde donde aparecio. */
export function floatingAxes(
  dx: number,
  dy: number,
  radiusPx: number = FLOATING_JOYSTICK.radiusPx,
  deadZone: number = FLOATING_JOYSTICK.deadZone,
): FloatingAxes {
  const length = Math.hypot(dx, dy);
  const k = length > radiusPx ? radiusPx / length : 1;
  const knob: [number, number] = [dx * k, dy * k];
  const magnitude = Math.min(1, length / radiusPx);
  if (magnitude < deadZone) return { x: 0, z: 0, knob, active: false };
  return { x: knob[0] / radiusPx, z: knob[1] / radiusPx, knob, active: true };
}
