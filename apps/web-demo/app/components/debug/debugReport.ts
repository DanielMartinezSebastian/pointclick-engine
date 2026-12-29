/** Una sala y el punto que pisa el protagonista, en píxeles del juego original. */
export interface DebugSpot { room: string; x: number; y: number }

/** `18` o `18,150,136`; nada, si viene vacío. */
export function parseDebug(value: string): { room: string; at?: [number, number] } | null {
  const [room, x, y] = value.split(",").map((part) => part.trim());
  if (!room) return null;
  const at = [Number(x), Number(y)];
  return x && y && at.every(Number.isFinite) ? { room, at: [at[0]!, at[1]!] } : { room };
}

export function debugLink(href: string, { room, x, y }: DebugSpot): string {
  const url = new URL(href);
  url.search = "";
  return `${url.href}?debug=${room},${x},${y}`;
}

export function reportText({ game, label, spot, link, brief, save }: { game: string; label?: string; spot: DebugSpot | null; link: string; brief: Record<string, unknown>; save?: unknown }): string {
  return [
    `${game} · ${spot ? `sala ${label ?? spot.room} · en ${spot.x}, ${spot.y}` : "portada"}`, link,
    ...Object.entries(brief).map(([name, value]) => `${name}: ${typeof value === "string" ? value : JSON.stringify(value)}`),
    ...(save === undefined ? [] : [`partida: ${JSON.stringify(save)}`]),
  ].join("\n");
}
