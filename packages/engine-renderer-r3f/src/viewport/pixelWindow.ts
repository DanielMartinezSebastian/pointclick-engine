/**
 * Ventana que sigue al personaje sobre un fotograma de pixel art (puro). El juego se pinta entero a su tamaño exacto
 * y la ventana enseña un trozo, escalado de forma uniforme: nada se estira ni cambia de proporción, solo se recorta.
 * Sirve para móviles, donde la sala entera quedaría diminuta o con franjas.
 */
export interface PixelWindowLayout {
  /** Escala uniforme del fotograma (px de pantalla por px del fotograma). */
  scale: number;
  /** Tamaño visible, en px del fotograma (como mucho, el fotograma entero). */
  viewWidth: number;
  viewHeight: number;
}

/**
 * Escala y trozo visible para un hueco de `available` px. `zoom` 0 encaja el fotograma entero (con franjas); 1 lo
 * cubre (llena ancho y alto y recorta lo que sobra); en medio, interpola.
 */
export function pixelWindowLayout(frame: [number, number], available: [number, number], zoom: number): PixelWindowLayout {
  const [fw, fh] = frame, [aw, ah] = available;
  // Sin hueco medido todavía (primer render): nada visible, en vez de dividir por cero.
  if (!(aw > 0 && ah > 0 && fw > 0 && fh > 0)) return { scale: 0, viewWidth: 0, viewHeight: 0 };
  const contain = Math.min(aw / fw, ah / fh);
  const cover = Math.max(aw / fw, ah / fh);
  const z = Math.min(1, Math.max(0, zoom));
  const scale = contain + (cover - contain) * z;
  return { scale, viewWidth: Math.min(fw, aw / scale), viewHeight: Math.min(fh, ah / scale) };
}

/**
 * Como `pixelWindowLayout`, con zoom libre: `factor` 1 cubre el hueco; más, acerca; menos, aleja hasta enseñar el
 * fotograma entero (de ahí no pasa).
 */
export function pixelWindowZoom(frame: [number, number], available: [number, number], factor: number): PixelWindowLayout {
  const cover = pixelWindowLayout(frame, available, 1);
  if (!(cover.scale > 0)) return cover;
  const scale = Math.max(pixelWindowLayout(frame, available, 0).scale, cover.scale * factor);
  return { scale, viewWidth: Math.min(frame[0], available[0] / scale), viewHeight: Math.min(frame[1], available[1] / scale) };
}

/**
 * Inicio de la ventana en un eje (px del fotograma) para seguir a `target`: centrada en él mientras quepa y pegada
 * a los bordes del fotograma al llegar a ellos. Con zona muerta, solo se mueve cuando el objetivo sale de ella.
 */
export function pixelWindowOffset(target: number, viewSize: number, frameSize: number, current: number, deadZone = 0): number {
  const max = Math.max(0, frameSize - viewSize);
  const center = current + viewSize / 2;
  let next = current;
  if (target > center + deadZone) next = target - deadZone - viewSize / 2;
  else if (target < center - deadZone) next = target + deadZone - viewSize / 2;
  return Math.min(max, Math.max(0, next));
}

/** Ventana desplazada a mano (arrastre), dentro del fotograma. */
export function clampPixelWindow(offset: number, viewSize: number, frameSize: number): number {
  return Math.min(Math.max(0, frameSize - viewSize), Math.max(0, offset));
}
