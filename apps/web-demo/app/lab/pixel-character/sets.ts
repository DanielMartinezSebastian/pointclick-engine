// The sets that come with the lab, made of boxes: nothing to download and no licences. A person is 2 units tall, the floor is at height 0, and z comes towards the viewer.
import * as THREE from "three";
import type { Settings } from "@pointclick-engine/engine-studio/pixel";

export const PERSON = 2;
export type Lamp = { x: number; y: number; z: number; color: string; /** In units. */ reach: number; strength: number };
export type SceneSet = {
  id: string; name: string; hint: string; make: () => THREE.Object3D;
  /** Its camera, its light and its look. */
  settings: Partial<Settings>;
  sky: [top: string, bottom: string];
  /** Where it can be trodden, and what stands in the middle: [x, z] and [x0, z0, x1, z1]. */
  floor: [number, number][]; blocks: [number, number, number, number][];
  /** What the engine adds when it is played. */
  ambient: number; lamps?: Lamp[];
};

const colour = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const matt = (hex: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 1, ...extra });
const glowing = (hex: string) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: .3, roughness: 1 });
/** The same noise every time. */
const grain = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

/** A drawing of `w` x `h` points, each one with the colour that `paint` gives it. */
function drawing(w: number, h: number, paint: (x: number, y: number) => string): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...colour(paint(x, y)), 255], (y * w + x) * 4);
  const texture = new THREE.DataTexture(data, w, h); texture.colorSpace = THREE.SRGBColorSpace; texture.flipY = true; texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true; return texture;
}
const pick = (tones: readonly string[], x: number, y: number) => tones[Math.floor(grain(x, y) * tones.length)]!;
/** Slabs or bricks of `w` x `h` points with their joints. `shift` moves every other row by half a piece. */
const masonry = (w: number, h: number, tones: readonly string[], joint: string, shift: boolean, across = 6, down = 6) =>
  drawing(w * across, h * down, (x, y) => { const row = Math.floor(y / h), px = (x + (shift && row % 2 ? w / 2 : 0)) % (w * across); return x < 0 || px % w === 0 || y % h === 0 ? joint : pick(tones, Math.floor(px / w), row); });
const planks = (tones: readonly string[], joint: string, wide = 6, long = 48, count = 8) => drawing(wide * count, long * 2, (x, y) => { const n = Math.floor(x / wide), cut = (y + Math.floor(grain(n, 3) * long)) % long; return x % wide === 0 || cut === 0 ? joint : pick(tones, n, Math.floor((y + Math.floor(grain(n, 3) * long)) / long)); });

function builder() {
  const root = new THREE.Group(), add = (geometry: THREE.BufferGeometry, material: THREE.Material, [x, y, z]: readonly number[], turn = 0) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x!, y!, z!); mesh.rotation.y = turn; root.add(mesh); return mesh; };
  return {
    root, add,
    /** Standing on `at`, not around it. */
    box: ([w, h, d]: readonly [number, number, number], [x, y, z]: readonly [number, number, number], material: THREE.Material, turn = 0) => add(new THREE.BoxGeometry(w, h, d), material, [x, y + h / 2, z], turn),
    pole: (radius: number, h: number, [x, y, z]: readonly [number, number, number], material: THREE.Material, top = radius, sides = 12) => add(new THREE.CylinderGeometry(top, radius, h, sides), material, [x, y + h / 2, z]),
    /** A floor whose drawing is repeated each `each` units. */
    ground: (texture: THREE.Texture, [w, d]: readonly [number, number], [x, y, z]: readonly [number, number, number], each: readonly [number, number]) => { texture.repeat.set(w / each[0], d / each[1]); const mesh = add(new THREE.PlaneGeometry(w, d), matt("#ffffff", { map: texture }), [x, y, z]); mesh.rotation.x = -Math.PI / 2; return mesh; },
    /** A wall that looks at the viewer, or to the right with a quarter of a turn. */
    wall: (texture: THREE.Texture, [w, h]: readonly [number, number], [x, y, z]: readonly [number, number, number], each: readonly [number, number], turn = 0) => { texture.repeat.set(w / each[0], h / each[1]); return add(new THREE.PlaneGeometry(w, h), matt("#ffffff", { map: texture, side: THREE.DoubleSide }), [x, y + h / 2, z], turn); },
  };
}

function room() {
  const { root, box, pole, ground, wall } = builder(), wood = matt("#7a4a32"), dark = matt("#4c2f2a"), cream = matt("#e4d3a8"), red = matt("#a8473c"), gold = matt("#c79a45");
  ground(masonry(16, 16, ["#b58a63", "#a87c58", "#bf9670"], "#7d5a44", false), [12, 7], [0, 0, .5], [6, 6]);
  wall(masonry(12, 40, ["#4f7476", "#4a6e71"], "#456769", false), [12, 4.6], [0, 0, -3], [3.2, 9]); wall(masonry(12, 40, ["#456769", "#416265"], "#3d5c5f", false), [7, 4.6], [-6, 0, .5], [3.2, 9], Math.PI / 2);
  box([12, .22, .12], [0, 0, -2.94], dark); box([12, .16, .16], [0, 4.4, -2.92], dark);
  // The window, with the light of the afternoon; the door; and the shelf.
  box([2.3, 1.9, .1], [-3, 1.5, -2.95], dark); box([.96, 1.6, .1], [-3.52, 1.65, -2.9], glowing("#f3d58b")); box([.96, 1.6, .1], [-2.48, 1.65, -2.9], glowing("#f3d58b")); box([2.6, .12, .4], [-3, 1.4, -2.8], wood);
  box([1.5, 2.9, .12], [3.7, 0, -2.94], dark); box([1.24, 2.72, .1], [3.7, 0, -2.86], red); box([.12, .12, .14], [4.15, 1.3, -2.76], gold);
  box([1.9, 2.5, .5], [.4, 0, -2.7], wood); for (const y of [.35, 1.05, 1.75]) { box([1.7, .56, .1], [.4, y, -2.44], dark); for (let i = 0; i < 9; i++) box([.13, .34 + grain(i, y) * .18, .12], [-.32 + i * .18, y, -2.38], [red, cream, matt("#47726b"), gold][Math.floor(grain(y * 9, i) * 4)]!); }
  // A rug, a table with its lamp, and a column to go behind.
  box([4.2, .03, 2], [-1.2, 0, .9], red); box([3.8, .035, 1.6], [-1.2, 0, .9], gold); box([3.6, .04, 1.4], [-1.2, 0, .9], red);
  box([1.9, .12, .9], [-3.6, .86, -.5], wood); for (const x of [-4.4, -2.8]) for (const z of [-.85, -.15]) box([.12, .86, .12], [x, 0, z], dark);
  pole(.16, .08, [-4, .98, -.5], gold); pole(.04, .4, [-4, 1, -.5], gold); pole(.3, .34, [-4, 1.34, -.5], glowing("#ffd98f"), .18);
  box([.62, .2, .62], [1.9, 0, .7], cream); pole(.22, 4.2, [1.9, .2, .7], cream); box([.62, .2, .62], [1.9, 4.2, .7], cream);
  // Three steps, up to nowhere.
  for (let i = 0; i < 3; i++) box([1.7, .3 * (i + 1), .6], [5, 0, .4 - i * .6], matt(["#b9a27c", "#ad966f", "#a18a64"][i]!)); return root;
}

function dock() {
  const { root, box, pole, ground } = builder(), wood = matt("#6d4a38"), dark = matt("#3f2d2b"), rope = matt("#c7a56b"), green = matt("#3f6b5e");
  ground(drawing(64, 64, (x, y) => (grain(Math.floor(x / 9 + y / 3), y) > .86 ? "#7fb3b4" : pick(["#2c5b70", "#2f6176", "#2a566b"], Math.floor(x / 16), y))), [16, 12], [0, -1.1, 0], [8, 8]);
  const deck = ground(planks(["#9a6f4e", "#8d6447", "#a47957"], "#5b3f31"), [11.6, 3.6], [0, 0, .2], [3.2, 7]); deck.name = "deck"; box([11.6, .3, .16], [0, -.3, 2], wood);
  for (const x of [-5, -1.7, 1.7, 5]) { box([.3, 2.1, .3], [x, -1.4, 2.02], dark); box([.3, 1.5, .3], [x, -.7, -1.6], dark); } for (const x of [-3.35, 0, 3.35]) box([3, .08, .08], [x, .55, -1.6], rope);
  box([1.1, 1, 1], [-4, 0, -.7], wood, .2); box([.8, .75, .8], [-3.9, 1, -.75], matt("#80573f"), -.15); box([1.1, .1, 1], [-2.7, 0, -.9], green);
  for (const [x, z] of [[2.7, -.6], [3.5, -.9]] as const) { pole(.36, 1.05, [x, 0, z], matt("#7d5139"), .36); pole(.39, .08, [x, .22, z], dark); pole(.39, .08, [x, .74, z], dark); }
  pole(.12, 2.7, [5.1, 0, -.9], dark); box([.36, .46, .36], [5.1, 2.7, -.9], glowing("#ffd27a")); box([.46, .1, .46], [5.1, 3.16, -.9], dark);
  // A boat, a little further.
  box([2.6, .5, 1], [.4, -1, -3.4], matt("#a8473c")); pole(.05, 2.4, [.4, -.6, -3.4], dark); box([.06, 1.5, .9], [.45, .1, -3.4], matt("#e4d8b8")); return root;
}

function street() {
  const { root, box, pole, ground, wall } = builder(), stone = matt("#cfc2a6"), dark = matt("#4a4550"), glass = matt("#7fb1bf"), green = matt("#4f8a55");
  ground(masonry(14, 10, ["#b9ada0", "#ada194", "#c3b8aa"], "#8e8378", true), [14, 3.4], [0, 0, -1.3], [5, 4]); ground(masonry(20, 14, ["#7d7f8a", "#757782"], "#6a6c77", true), [14, 3.6], [0, -.12, 2.2], [6, 5]); box([14, .14, .16], [0, -.13, .42], stone);
  wall(masonry(16, 8, ["#c9835f", "#bf7855", "#d08d69"], "#a5664a", true), [8.4, 6], [-1.8, 0, -3], [2.6, 1.7]); wall(masonry(16, 8, ["#d9c48e", "#d2bc85"], "#b7a26e", true), [4.4, 6], [4.6, 0, -2.95], [2.6, 1.7]);
  for (const x of [-4.6, -.2]) { box([1.4, 1.5, .1], [x, 2.7, -2.96], stone); box([1.1, 1.24, .1], [x, 2.83, -2.92], glass); box([1.6, .12, .3], [x, 2.62, -2.86], stone); }
  box([3, 1.7, .1], [-3.6, .5, -2.95], dark); box([2.7, 1.45, .1], [-3.6, .62, -2.9], glass); for (let i = 0; i < 8; i++) box([.4, .1, 1], [-5 + i * .4, 2.35, -2.5], matt(i % 2 ? "#efe3c4" : "#b8463f")).rotation.x = .35;
  box([1.3, 2.4, .1], [-.7, 0, -2.95], dark); box([1.06, 2.22, .1], [-.7, 0, -2.9], matt("#3f6b7a")); box([1.4, 2.6, .1], [4.4, 0, -2.9], matt("#6d4a38")); box([.5, .5, .1], [4.4, 1.7, -2.84], glass);
  // A tree in its square, a bench, a letter box.
  box([1.1, .16, 1.1], [2.4, 0, -1], stone); pole(.14, 1.7, [2.4, .1, -1], matt("#6d4a38"), .1); for (const [x, y, z, r] of [[2.4, 2.4, -1, .95], [1.9, 2.1, -.9, .62], [2.95, 2.15, -1.1, .66], [2.45, 3.1, -1.05, .62]] as const) { const crown = root.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), green)).children.at(-1)!; crown.position.set(x, y, z); }
  box([1.9, .1, .5], [-3.4, .48, -.7], matt("#8a5a3c")); box([1.9, .5, .08], [-3.4, .66, -.95], matt("#8a5a3c")); for (const x of [-4.2, -2.6]) box([.1, .48, .46], [x, 0, -.7], dark); pole(.24, 1.05, [5.2, 0, -.6], matt("#b8463f"), .24); return root;
}

function night() {
  const { root, box, pole, ground, wall } = builder(), iron = matt("#39414f"), stone = matt("#7c8296");
  ground(masonry(12, 9, ["#6d7388", "#646a7e", "#757c92"], "#4f5568", true), [14, 7], [0, 0, .5], [5, 4]); wall(masonry(14, 7, ["#6a6f86", "#61667c", "#72778e"], "#4b5064", true), [14, 2.2], [0, 0, -3], [3, 1.6]); box([14, .18, .4], [0, 2.2, -3], stone);
  for (let i = 0; i < 17; i++) { box([.06, 1.1, .06], [-6.2 + i * .78, 2.38, -3], iron); } box([14, .07, .07], [0, 3.2, -3], iron);
  // The lamp post, a well and some rubbish.
  pole(.2, .3, [-2.1, 0, -.6], iron); pole(.08, 3.3, [-2.1, .2, -.6], iron); box([.5, .1, .5], [-2.1, 3.48, -.6], iron); pole(.2, .48, [-2.1, 3.56, -.6], glowing("#ffe0a0"), .28, 6); box([.6, .1, .6], [-2.1, 4.04, -.6], iron);
  pole(.86, .8, [2.6, 0, -.7], stone, .86, 10); pole(.66, .82, [2.6, 0, -.7], matt("#1f2433"), .66, 10); for (const x of [1.75, 3.45]) box([.13, 1.9, .13], [x, 0, -.7], matt("#5a4438")); box([2.2, .12, 1.1], [2.6, 1.9, -.7], matt("#6b4337")); pole(.3, .8, [5, 0, -1.6], iron, .34); box([.9, .5, .6], [-5, 0, -1.9], matt("#5a4438"), .3); return root;
}

function crypt() {
  const { root, box, pole, ground, wall } = builder(), stone = matt("#7d7a80"), pale = matt("#96929a"), iron = matt("#33303a"), flame = glowing("#ffb35c");
  ground(masonry(16, 16, ["#5f5a63", "#57525b", "#67626c"], "#403c46", true), [12, 7], [0, 0, .5], [5, 5]); wall(masonry(18, 9, ["#5a5560", "#524d58", "#625d69"], "#3b3742", true), [12, 5], [0, 0, -3], [3, 1.7]);
  for (const x of [-4.4, -1.5, 1.5, 4.4]) { box([.8, .3, .5], [x, 0, -2.8], pale); box([.56, 4, .36], [x, .3, -2.82], stone); box([.8, .26, .5], [x, 3.5, -2.8], pale); }
  for (const x of [-3, 3]) { box([.1, .5, .16], [x, 2, -2.9], iron); pole(.13, .16, [x, 2.4, -2.8], iron, .18, 8); pole(.12, .4, [x, 2.52, -2.8], flame, .01, 6); }
  box([1.6, 2.7, .1], [0, 0, -2.97], iron); for (let i = 0; i < 6; i++) box([.07, 2.6, .08], [-.62 + i * .25, 0, -2.9], pale);
  for (const x of [-4.1, 4.1]) { box([.9, .3, .9], [x, 0, .9], pale); pole(.3, 4.6, [x, .3, .9], stone, .28, 10); }
  box([1.5, .7, 2.4], [-.2, 0, -.9], stone); box([1.7, .16, 2.6], [-.2, .7, -.9], pale); return root;
}

function reference() {
  const { root, ground, wall } = builder(); ground(masonry(10, 10, ["#8f969c"], "#7b838a", false, 4, 4), [14, 8], [0, 0, .5], [4, 4]); wall(masonry(10, 10, ["#a4abb1"], "#929aa1", false, 4, 4), [14, 6], [0, 0, -3], [4, 4]); return root;
}

const DAY: Partial<Settings> = { light: -40, lightHeight: 48, keyLight: 85, keyColor: "#fff0d2", fillLight: 45, fillColor: "#d5e6ff" };
export const SETS: readonly SceneSet[] = [
  { id: "room", name: "Habitación", hint: "Una columna para pasar por detrás, una mesa y tres peldaños", make: room, settings: { ...DAY, elevation: 24, span: 10.4, targetY: 1.6, light: -35, keyColor: "#ffe6bd", fillLight: 40 }, sky: ["#2c3f4c", "#2c3f4c"], floor: [[-5.7, -2.5], [4, -2.5], [4, .8], [5.8, .8], [5.8, 3], [-5.7, 3]], blocks: [[-4.7, -1.1, -2.5, .1], [1.55, .35, 2.25, 1.05]], ambient: 100 },
  { id: "dock", name: "Muelle", hint: "Tablas, agua y un farol encendido", make: dock, settings: { ...DAY, elevation: 22, span: 11, targetY: .9, light: 40, lightHeight: 35, keyColor: "#ffd9ae", fillColor: "#bfd6ee" }, sky: ["#39587c", "#e9b98c"], floor: [[-5.6, -1.2], [5.6, -1.2], [5.6, 1.8], [-5.6, 1.8]], blocks: [[-4.7, -1.3, -2.1, -.1], [2.3, -1.3, 3.9, -.2], [4.9, -1.2, 5.4, -.7]], ambient: 88, lamps: [{ x: 5.1, y: 2.9, z: -.6, color: "#ffcf80", reach: 5, strength: .9 }] },
  { id: "street", name: "Calle de día", hint: "Sol fuerte y sombras marcadas", make: street, settings: { ...DAY, elevation: 20, span: 11.4, targetY: 1.9, light: -50, keyLight: 100 }, sky: ["#6fb3d6", "#d5ebe8"], floor: [[-6, -2.4], [6, -2.4], [6, 3], [-6, 3]], blocks: [[-4.5, -1.1, -2.3, -.3], [1.8, -1.6, 3, -.4], [4.9, -.9, 5.5, -.3]], ambient: 100 },
  { id: "night", name: "Farola de noche", hint: "Casi todo oscuro: la luz la pone el motor", make: night, settings: { ...DAY, elevation: 22, span: 10.8, targetY: 1.7, light: 35, lightHeight: 60, keyLight: 45, keyColor: "#a9bbf0", fillLight: 40, fillColor: "#8f9fd6" }, sky: ["#141a33", "#3a4270"], floor: [[-5.8, -2.5], [5.8, -2.5], [5.8, 3], [-5.8, 3]], blocks: [[-2.4, -.9, -1.8, -.3], [1.6, -1.6, 3.6, .2], [4.6, -2, 5.4, -1.2], [-5.6, -2.4, -4.4, -1.5]], ambient: 55, lamps: [{ x: -2.1, y: 3.5, z: .1, color: "#ffd28a", reach: 7, strength: 2.4 }] },
  { id: "crypt", name: "Cripta", hint: "Dos columnas delante, antorchas y piedra", make: crypt, settings: { ...DAY, elevation: 26, span: 10.2, targetY: 1.6, light: 20, lightHeight: 55, keyLight: 60, keyColor: "#ffd3a6", fillLight: 38, fillColor: "#a5a3cc" }, sky: ["#1b1822", "#1b1822"], floor: [[-5.6, -2.3], [5.6, -2.3], [5.6, 3], [-5.6, 3]], blocks: [[-1.1, -2.3, .7, .4], [-4.6, .4, -3.6, 1.4], [3.6, .4, 4.6, 1.4]], ambient: 60, lamps: [{ x: -3, y: 2.7, z: -2.2, color: "#ffab5c", reach: 5, strength: 1.7 }, { x: 3, y: 2.7, z: -2.2, color: "#ffab5c", reach: 5, strength: 1.7 }] },
  { id: "reference", name: "Suelo de referencia", hint: "Gris, con una cuadrícula, para medir", make: reference, settings: { ...DAY, elevation: 24, span: 10.4, targetY: 1.6 }, sky: ["#a4abb1", "#a4abb1"], floor: [[-6, -2.5], [6, -2.5], [6, 3], [-6, 3]], blocks: [], ambient: 100 },
];
