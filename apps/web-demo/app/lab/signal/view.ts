import { PICTURE } from "../../../lab-content/signal/scene";

const clamp = (n: number, least: number, most: number) => (least > most ? (least + most) / 2 : Math.min(most, Math.max(least, n)));
/** How much of the picture is seen, in its own units. The height is the one that counts, standing or lying down; a wide screen cannot see beyond the sides. */
export const seenOf = (height: number, aspect: number): [number, number] => { const tall = Math.min(height, PICTURE.height, PICTURE.width / aspect); return [tall * aspect, tall]; };
/** Its middle, without showing what there is beyond: x from the middle of the picture, y from its top. */
export const keepInside = ([x, y]: readonly [number, number], [width, height]: readonly [number, number]): [number, number] => [clamp(x, (width - PICTURE.width) / 2, (PICTURE.width - width) / 2), clamp(y, height / 2, PICTURE.height - height / 2)];
/** Where a point of the room falls in the picture, and how big things are there. */
export const inPicture = (x: number, y: number, z: number): [number, number, number] => { const scale = PICTURE.distance / (PICTURE.distance - z); return [x * scale, PICTURE.horizon * PICTURE.height - (y - PICTURE.eye) * scale, scale]; };
