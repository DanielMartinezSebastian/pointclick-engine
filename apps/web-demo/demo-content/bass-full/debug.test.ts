import { expect, it } from "vitest";
import { bassAt, bassItems, bassRooms, pixelOf, roomNumber } from "./debug";
import { BASS_FULL_CONTENT, BASS_FULL_RULES } from "./index";

const NAMES = new Proxy({}, { get: (_, name) => String(name) }) as Parameters<typeof bassRooms>[0];

it("every room is in the list, and each one opens its own", () => {
  const rooms = bassRooms(NAMES);
  expect(new Set(rooms.map(({ id }) => id)).size).toBe(BASS_FULL_CONTENT.scenes.length);
  for (const { id } of rooms) expect(roomNumber(bassAt(id)!.sceneId)).toBe(id);
  expect(bassAt("no-existe")).toBeNull();
});

it("the spot asked for is the one that is read", () => {
  for (const spot of [[18, 100], [150, 136], [300, 184]] as [number, number][]) { const { x, y } = pixelOf(bassAt("18", spot)!.playerPosition!); expect([x, y]).toEqual(spot); }
});

it("every object has a name", () => {
  const names = new Map(BASS_FULL_RULES.map(({ key, phrases }) => [key, phrases[0]])), items = bassItems((key) => names.get(key));
  expect(new Set(items.map(({ id }) => id)).size).toBe(BASS_FULL_CONTENT.items!.length);
  expect(BASS_FULL_CONTENT.items!.filter(({ name }) => !names.get(name)).map(({ id }) => id)).toEqual([]);
});

it("jumping keeps what was done", () => {
  const before = { ...bassAt("18")!, flags: { hecho: true } }, after = bassAt("91", undefined, before)!;
  expect([after.flags.hecho, after.flags["foster.set"], after.inventory]).toEqual([true, 3, before.inventory]);
});
