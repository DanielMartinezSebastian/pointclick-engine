/** A room and the point the main character treads, in pixels of the original game. */
export interface DebugSpot { room: string; x: number; y: number }

/** `18` or `18,150,136`; nothing, if it comes empty. */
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
