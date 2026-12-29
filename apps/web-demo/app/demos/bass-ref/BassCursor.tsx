"use client";
import { GameCursor } from "@pointclick-engine/engine-ui";
import { useBassPixel } from "./bassUi";
import { CURSORS } from "./cursors";

/** Whatever covers the scene from inside (the terminal, a card) uses the pointer of the page, not the one underneath. */
const inGame = (target: Element) => target.closest("[data-game-cursor], [data-page-cursor]")?.hasAttribute("data-game-cursor") ?? false;

/**
 * The original pointer of the game on the rest of the page (frame, bars and menus), at the same size as inside: over the scene, `BassOverlay` paints
 * it.
 */
export function BassCursor() {
  const pixel = useBassPixel();
  // Without a game on the screen, the size it would have if there were one: 22 pixels of the game, out of 192 rows.
  const size = pixel ? { width: 22 * pixel[0], height: 22 * pixel[1] } : { width: "calc(22 * min(100vw, 100dvh * 1600 / 1152) / 320)", height: "calc(22 * min(72vw, 100dvh) / 192)" };
  return <GameCursor data-testid="page-cursor" hiddenOver={inGame} style={{ imageRendering: "pixelated", background: `url(${CURSORS.normal.src}) 0 0 / 100% 100% no-repeat`, ...size }} />;
}
