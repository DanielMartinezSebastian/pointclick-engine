import type { CharacterClip, CharacterDefinition } from "./character";

type View = "front" | "back" | "side";

/** A frame of the placeholder figure, drawn right here: 32x64 fat pixels. `step` parts the legs (-1, 0, 1) and `talk` opens the mouth. */
function frame(view: View, step = 0, talk = false): string {
  const box = (x: number, y: number, w: number, h: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const skin = "#e8b796", hair = "#4a3a35", coat = "#3f7f86", dark = "#2f5f66", legs = "#39405a", shoes = "#23222b";
  const bob = step ? 1 : 0, body = [
    // Legs: sideways they cross; from the front, one goes up.
    ...(view === "side"
      ? [box(14 - step * 3, 42, 5, 17, "#2d3349"), box(14 - step * 3, 59, 7, 3, shoes), box(14 + step * 3, 42, 5, 17, legs), box(14 + step * 3, 59, 7, 3, shoes)]
      : [box(10, 42, 5, 17 - (step > 0 ? 3 : 0), legs), box(10, 59 - (step > 0 ? 3 : 0), 5, 3, shoes), box(17, 42, 5, 17 - (step < 0 ? 3 : 0), legs), box(17, 59 - (step < 0 ? 3 : 0), 5, 3, shoes)]),
    box(view === "side" ? 11 : 9, 22 + bob, view === "side" ? 10 : 14, 21, coat),
    ...(view === "side" ? [box(14 + step * 2, 24 + bob, 4, 15, dark), box(14 + step * 2, 39 + bob, 4, 3, skin)] : [box(6, 23 + bob, 3, 16, dark), box(23, 23 + bob, 3, 16, dark), box(6, 39 + bob, 3, 3, skin), box(23, 39 + bob, 3, 3, skin)]),
    box(10, 6 + bob, 12, 15, view === "back" ? hair : skin), box(10, 4 + bob, 12, 5, hair),
    ...(view === "front" ? [box(12, 13 + bob, 2, 2, shoes), box(18, 13 + bob, 2, 2, shoes), box(14, 17 + bob, 4, talk ? 3 : 1, "#8c4a3f")] : []),
    ...(view === "side" ? [box(10, 6 + bob, 5, 9, hair), box(19, 13 + bob, 2, 2, shoes), box(19, 17 + bob, 3, talk ? 3 : 1, "#8c4a3f")] : []),
  ].join("");
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="128" viewBox="0 0 32 64" shape-rendering="crispEdges">${body}</svg>`)}`;
}

const walk = (view: View): CharacterClip => ({ frames: [1, 0, -1, 0].map((step) => frame(view, step)), fps: 7, loop: true });
const still = (view: View): CharacterClip => ({ frames: [frame(view)], fps: 1, loop: true });
const talk = (view: View): CharacterClip => ({ frames: [frame(view), frame(view, 0, true)], fps: 7, loop: true });

/** A placeholder character, without files: the one that comes out if `character` is not given, to see the game running before its art is ready. */
export const PLACEHOLDER_CHARACTER: CharacterDefinition = {
  id: "placeholder",
  clips: { idle: still("front"), north: walk("back"), south: walk("front"), east: walk("side"), west: { ...walk("side"), mirror: true } },
  stand: { north: still("back"), south: still("front"), east: still("side"), west: { ...still("side"), mirror: true } },
  speaking: talk("front"),
  size: [1.4, 2.94],
};

/** A 3D character (see `CharacterDefinition.model`), at scale 1 all over the scene unless `more.size` says otherwise. */
export function modelCharacter(id: string, model: NonNullable<CharacterDefinition["model"]>, more: Partial<Omit<CharacterDefinition, "id" | "model">> = {}): CharacterDefinition {
  return { ...PLACEHOLDER_CHARACTER, size: [1, 1], ...more, id, model };
}
