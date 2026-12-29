"use client";
import { GameCursor } from "@pointclick-engine/engine-ui";
import { useBassPixel } from "./bassUi";
import { CURSORS } from "./cursors";

/** Lo que tapa la escena desde dentro (el terminal, una ficha) usa el puntero de la página, no el de debajo. */
const inGame = (target: Element) => target.closest("[data-game-cursor], [data-page-cursor]")?.hasAttribute("data-game-cursor") ?? false;

/** El puntero original del juego en el resto de la página (marco, franjas y menús), al mismo tamaño que dentro: sobre la escena lo pinta `BassOverlay`. */
export function BassCursor() {
  const pixel = useBassPixel();
  // Sin partida en pantalla, el tamaño que tendría si la hubiera: 22 píxeles del juego, de 192 filas.
  const size = pixel ? { width: 22 * pixel[0], height: 22 * pixel[1] } : { width: "calc(22 * min(100vw, 100dvh * 1600 / 1152) / 320)", height: "calc(22 * min(72vw, 100dvh) / 192)" };
  return <GameCursor data-testid="page-cursor" hiddenOver={inGame} style={{ imageRendering: "pixelated", background: `url(${CURSORS.normal.src}) 0 0 / 100% 100% no-repeat`, ...size }} />;
}
