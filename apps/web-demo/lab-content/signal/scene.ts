import type { GameCharacter, GameSceneConfig, SceneModel } from "@pointclick-engine/engine-core";
import { SIGNAL_CAMERA, type SignalRoom } from "../../app/components/signal/room";
import { COUNTER_HEIGHT, VERA_HEIGHT } from "../../app/components/signal/dimensions";

/** One unit is about 46 cm: service doors and Vera now share a physical scale. */
export const ROOM = { half: 16.5, back: -14, front: 20, height: 17, door: { x: 1.5, width: 7.5, height: 5.6 } } as const;
export const VESTIBULE_ROOM: SignalRoom = { picture: { width: 31.5, height: 21 }, size: 21, receptors: [
  { id: "counter", near: [-8, -4.5, 4.2], min: [-14, -0.1, -8.4], max: [-3.2, 3, -4.9] },
  { id: "television", near: [-5.5, -9, 5], min: [-7.6, 4.6, -14.2], max: [-2.6, 9.2, -10.5] },
] };

const box = (id: string, size: [number, number, number], position: [number, number, number], color: `#${string}`, more: Partial<SceneModel> = {}): SceneModel => ({ id, shape: "box", size, position, color, solid: true, ...more });
const MODELS: SceneModel[] = [
  box("counter", [10, COUNTER_HEIGHT, 2], [-8.8, 0, -6.6], "#4a4a4a"), box("counter-top", [10.5, 0.2, 2.5], [-8.7, COUNTER_HEIGHT, -6.5], "#9a9a9a", { solid: false }),
  box("pillar-left", [1.5, 17, 1.5], [-11.5, 0, 0], "#3c3c3c"), box("pillar-left-foot", [2.3, 1.7, 2.3], [-11.5, 0, 0], "#3c3c3c"),
  box("pillar-right", [1.5, 17, 1.5], [11.5, 0, -1], "#3c3c3c"), box("pillar-right-foot", [2.3, 1.7, 2.3], [11.5, 0, -1], "#3c3c3c"),
  box("crate-a", [1.7, 1.1, 1.4], [7.6, 0, -12.4], "#555555", { rotation: [0, 8, 0] }), box("crate-b", [1.2, 0.9, 1.1], [7.4, 1.1, -12.4], "#666666", { solid: false }), box("crate-c", [1.5, 1.3, 1.5], [14.6, 0, -8.5], "#555555"),
  box("papers-a", [1.4, 0.5, 0.9], [-5.4, COUNTER_HEIGHT + 0.2, -6.7], "#8a8a8a", { solid: false, rotation: [0, 12, 0] }), box("papers-b", [1, 0.4, 0.8], [-5.5, COUNTER_HEIGHT + 0.7, -6.7], "#8a8a8a", { solid: false, rotation: [0, -6, 0] }),
  // Against the glass, at both corners: they frame the picture, and nobody reaches them.
  box("near-left-a", [5, 3.4, 2.5], [-10.5, 0, 9.5], "#101010", { solid: false }), box("near-left-b", [2.4, 2.1, 2], [-7.2, 0, 9.8], "#101010", { solid: false }),
  box("near-right-a", [5.4, 2.9, 2.5], [10.8, 0, 9.5], "#101010", { solid: false }), box("near-right-b", [1.6, 1.7, 2], [7.5, 0, 9.8], "#101010", { solid: false }),
];

export const VESTIBULE: GameSceneConfig = {
  id: "lab-signal", label: "Vestíbulo", background: "", playerSpawn: [-3.5, 0.95, 0],
  ground: { minX: -16, maxX: 16, minZ: -13.5, maxZ: 8, y: -0.2, walkSpeed: [3, 3], runSpeed: [7.8, 7.8], momentum: { start: 0.28, stop: 0.5 }, walkable: { outline: [[-15.5, -13], [15.5, -13], [15.5, 7], [-15.5, 7]], clearance: [0.5, 0.5] } },
  walls: [], interactions: [], hotspots: [], models: MODELS, depthScale: { far: { z: -14, height: VERA_HEIGHT }, near: { z: 20, height: VERA_HEIGHT } }, camera: SIGNAL_CAMERA,
  lighting: {
    ambient: { color: "#ffffff", intensity: 0.02 },
    lights: [
      // The night outside, low and behind everything: it comes in through the door and draws the long shadows. The strongest, so it is the one that casts them.
      { id: "outside", kind: "spot", position: [6, 9.4, -36], direction: [-5.5, -8, 34], angle: 0.9, softness: 0.1, color: "#ffffff", intensity: 2.6, radius: 120 },
      { id: "counter-lamp", kind: "spot", position: [-10.5, 6.6, -9.5], direction: [0.15, -1, 0.1], angle: 1.6, softness: 0.9, color: "#ffffff", intensity: 2, radius: 9, castShadows: false },
      { id: "archive-lamp", kind: "spot", position: [13, 6.4, -12.2], direction: [-0.1, -1, 0.15], angle: 1.5, softness: 0.9, color: "#ffffff", intensity: 1.8, radius: 9, castShadows: false },
      // Enough to find the crank and the door of the archive, and no more.
      { id: "crank", kind: "point", position: [-10.5, 4.3, -11.4], color: "#ffffff", intensity: 0.5, radius: 4.6, castShadows: false },
      { id: "door", kind: "point", position: [13, 3.6, -11.2], color: "#ffffff", intensity: 0.3, radius: 4.6, castShadows: false },
      { id: "screen", kind: "point", position: [-5, 6.3, -11], color: "#ffffff", intensity: 0.28, radius: 7, castShadows: false },
    ],
  },
};

export const VERA: GameCharacter = { id: "vera", src: "/assets/lab/signal/vera.glb", lead: true, clips: { idle: "idle", walk: "walk", run: "run", talk: "talk" }, pace: 0.61, runPace: 2.2 };
