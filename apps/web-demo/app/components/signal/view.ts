import { LENS, type SignalRoom } from "./room";

type Picture = SignalRoom["picture"];
const clamp = (n: number, least: number, most: number) => (least > most ? (least + most) / 2 : Math.min(most, Math.max(least, n)));
/** How much of the picture is seen, in its own units. The height is the one that counts, standing or lying down; a wide screen cannot see beyond the sides. */
export const seenOf = (height: number, aspect: number, picture: Picture): [number, number] => { const tall = Math.min(height, picture.height, picture.width / aspect); return [tall * aspect, tall]; };
/** Its middle, without showing what there is beyond: x from the middle of the picture, y from its top. */
export const keepInside = ([x, y]: readonly [number, number], [width, height]: readonly [number, number], picture: Picture): [number, number] => [clamp(x, (width - picture.width) / 2, (picture.width - width) / 2), clamp(y, height / 2, picture.height - height / 2)];
/** Where a point of the room falls in the picture, and how big things are there. */
export const inPicture = (x: number, y: number, z: number, picture: Picture): [number, number, number] => { const scale = LENS.distance / (LENS.distance - z); return [x * scale, LENS.horizon * picture.height - (y - LENS.eye) * scale, scale]; };
/** From one value to another as the eye sees sizes: each step, so many times bigger. */
export const nearer = (from: number, to: number, part: number): number => from * (to / from) ** Math.min(1, Math.max(0, part));
