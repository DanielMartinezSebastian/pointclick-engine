/**
 * Ventana que sigue al personaje sobre un fotograma de pixel art (puro). El juego se pinta entero a su tamaño exacto
 * y la ventana enseña un trozo, escalado de forma uniforme: nada se estira ni cambia de proporción, solo se recorta.
 * Sirve para pantallas en vertical, donde la sala entera quedaría diminuta.
 */
export interface PixelWindowLayout {
  /** Escala uniforme del fotograma (px de pantalla por px del fotograma). */
  scale: number;
  /** Ancho visible, en px del fotograma (como mucho, el fotograma entero). */
  viewWidth: number;
}

/**
 * Escala y ancho visible para un hueco de `available` px. `zoom` 0 encaja la sala entera; 1 llena el alto del hueco
 * (recortando a los lados); en medio, interpola. `minViewWidth` limita el acercamiento (px del fotograma).
 */
export function pixelWindowLayout(
  frame: [number, number],
  available: [number, number],
  zoom: number,
  minViewWidth = 0,
): PixelWindowLayout {
  const [fw, fh] = frame, [aw, ah] = available;
  const fit = Math.min(aw / fw, ah / fh);
  const fill = Math.max(fit, Math.min(ah / fh, minViewWidth > 0 ? aw / minViewWidth : Infinity));
  const z = Math.min(1, Math.max(0, zoom));
  const scale = fit + (fill - fit) * z;
  return { scale, viewWidth: Math.min(fw, aw / scale) };
}

/**
 * Borde izquierdo de la ventana (px del fotograma) para seguir a `targetX`: centrada en él mientras quepa y pegada
 * a los bordes del fotograma al llegar a ellos. Con zona muerta, solo se mueve cuando el objetivo sale de ella.
 */
export function pixelWindowOffset(targetX: number, viewWidth: number, frameWidth: number, current: number, deadZone = 0): number {
  const max = Math.max(0, frameWidth - viewWidth);
  const center = current + viewWidth / 2;
  let next = current;
  if (targetX > center + deadZone) next = targetX - deadZone - viewWidth / 2;
  else if (targetX < center - deadZone) next = targetX + deadZone - viewWidth / 2;
  return Math.min(max, Math.max(0, next));
}
