import type { GameSceneConfig } from "@pointclick-engine/engine-core";
import { adventureScenes } from "../../adventure-content/scenes";
import { buildForegroundScene, ORIGINAL, type ForegroundSettings } from "./mine";
import { LAYER_PRESETS } from "./presets";
import { HEAP_REVIEW_WALLS } from "./heap";

export type ReviewScene = {
  id: string; label: string; image: string; version: string;
  source?: GameSceneConfig; prepared?: keyof typeof LAYER_PRESETS;
};
const labels: Record<string, string> = {
  "adv-room": "Habitación", "adv-town": "Pueblo", "adv-backlog": "Backlog",
  "adv-engine": "Sala de máquinas", "adv-heap": "Heap",
};
export const REVIEW_SCENES: ReviewScene[] = [
  { id: "mine", label: "Mina", image: ORIGINAL, version: "Original v2", prepared: "mine" },
  // The mine of the adventure (adv-mine) is already above as "Mina", with its lab layers.
  ...adventureScenes.filter((source) => source.id !== "adv-mine").map((source) => ({
    id: source.id, label: labels[source.id] ?? source.id, image: source.background!,
    version: "Fondo de la aventura", source,
    ...(source.id === "adv-backlog" ? { prepared: "backlog" as const } : {}),
    ...(source.id === "adv-engine" ? { prepared: "engine" as const } : {}),
    ...(source.id === "adv-heap" ? { prepared: "heap" as const } : {}),
    ...(source.id === "adv-town" ? { prepared: "town" as const } : {}),
  })),
  { id: "hallway", label: "Pasillo", image: "/assets/lab/foreground/hallway/original-v1.png", version: "Original v1 · referencia visual" },
];
export const reviewScene = (id: string | undefined) => REVIEW_SCENES.find((entry) => entry.id === id) ?? REVIEW_SCENES[0];
/** The historical backgrounds still keep their drafts under the usual file name. */
export const editorBackground = (entry: ReviewScene) => entry.image.startsWith("/assets/adventure/background/") ? entry.image.split("/").at(-1)! : entry.image;
export const maskEditorHref = (entry: ReviewScene) => `/lab/foreground/masks?scene=${encodeURIComponent(entry.id)}`;

/** It isolates the existing geometry and scale; it does not run the story or reproduce its setting. */
export function buildReviewScene(entry: ReviewScene, settings: ForegroundSettings): GameSceneConfig {
  if (entry.prepared === "mine") return buildForegroundScene(settings);
  if (!entry.source) throw new Error("Este fondo solo tiene vista de referencia");
  const { ground, walls, playerSpawn, depthScale } = structuredClone(entry.source);
  const preset = entry.prepared ? LAYER_PRESETS[entry.prepared] : undefined;
  return {
    id: `lab-foreground-${entry.id}`, label: entry.label, background: entry.image,
    ground, walls: entry.prepared === "heap" ? HEAP_REVIEW_WALLS : walls,
    playerSpawn, depthScale, interactions: [], planes: preset?.planes(settings) ?? [],
    camera: preset && settings.follow ? { follow: { x: 0.8, y: 0.15, smoothing: 0.35 } } : undefined,
  };
}
