/**
 * Botones del ratón desde gestos táctiles (puro, sin DOM). Las aventuras clásicas usan dos botones (BASS: izquierdo
 * mira y derecho usa; SCUMM: derecho, el verbo por defecto). En táctil se traducen así, sin cambiar el juego:
 *  - toque corto: botón izquierdo (0);
 *  - pulsación larga sin moverse, o un segundo dedo durante el toque: botón derecho (2);
 *  - con el «derecho fijado» (un botón de la interfaz), el siguiente toque corto es el derecho;
 *  - si el dedo se desplaza más de `slopPx`, no es un clic (arrastre o gesto del sistema): nada.
 */
export interface TouchButtonsConfig {
  /** Tiempo de pulsación que la convierte en botón derecho. */
  longPressMs: number;
  /** Desplazamiento máximo (px de pantalla) para que siga contando como toque: un pulgar apoyado rueda y tiembla. */
  slopPx: number;
  /** Un segundo dedo durante el toque lo hace botón derecho. */
  twoFingerSecondary: boolean;
}

export const TOUCH_BUTTONS_DEFAULTS: TouchButtonsConfig = { longPressMs: 400, slopPx: 16, twoFingerSecondary: true };

export type MouseButton = 0 | 2;

export interface TouchGesture {
  /** Tiempo que lleva (o llevó) el dedo apoyado. */
  heldMs: number;
  /** Mayor distancia al punto de apoyo. */
  movedPx: number;
  /** Dedos que llegaron a apoyarse a la vez. */
  fingers: number;
  /** El derecho estaba fijado para el siguiente toque. */
  latched: boolean;
}

/** ¿Ya se sabe que es el botón derecho, sin esperar a soltar? (pulsación larga o segundo dedo). */
export function isSecondaryNow(g: TouchGesture, config: TouchButtonsConfig = TOUCH_BUTTONS_DEFAULTS): boolean {
  if (g.movedPx > config.slopPx) return false;
  return g.heldMs >= config.longPressMs || (config.twoFingerSecondary && g.fingers >= 2);
}

/** Botón de un gesto al soltar, o null si no fue un clic. */
export function touchGestureButton(g: TouchGesture, config: TouchButtonsConfig = TOUCH_BUTTONS_DEFAULTS): MouseButton | null {
  if (g.movedPx > config.slopPx) return null;
  if (isSecondaryNow(g, config) || g.latched) return 2;
  return 0;
}
