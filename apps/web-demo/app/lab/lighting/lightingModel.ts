import type { GameSceneConfig, PlayerLight, ResolvedFocus } from "@pointclick-engine/engine-core";
import { adventureScenes, ADVENTURE_CHARACTERS } from "../../../adventure-content";
import { standOn } from "../../../adventure-content/layout";

export const BACKGROUNDS = [
  { id: "room", label: "Habitación" },
  { id: "town", label: "Pueblo" },
  { id: "backlog", label: "Mazmorra del backlog" },
  { id: "engine", label: "Sala del motor" },
  { id: "heap", label: "Volcán del heap" },
] as const;

export const DEFAULT_SETTINGS = {
  ambient: 0.08, flashlight: true, lamp: true, intensity: 1.4,
  radius: 14, angle: 65, softness: 0.4, color: "#fff1d0", original: false,
  overlays: true,
};
export type LightingSettings = typeof DEFAULT_SETTINGS;
export const CLEAR_FOCUS: ResolvedFocus = { background: 0, foreground: 0, sprites: 0 };
export type FocusRequest = ResolvedFocus & { ms: number; revision: number };
export const DEFAULT_FOCUS: FocusRequest = { ...CLEAR_FOCUS, ms: 600, revision: 0 };

export function playerLightSettings(settings: LightingSettings): PlayerLight {
  return {
    id: "lab-flashlight", kind: "spot", color: settings.color,
    intensity: settings.flashlight && !settings.original ? settings.intensity : 0,
    radius: settings.radius, angle: settings.angle * Math.PI / 180,
    softness: settings.softness,
  };
}

/** Copia visual de la aventura, sin guiones, salidas ni persistencia. Conserva su geometría. */
export function buildLabScene(background: string, settings: LightingSettings): GameSceneConfig {
  const source = adventureScenes.find((scene) => scene.id === `adv-${background}`);
  if (!source) throw new Error(`Escena de laboratorio desconocida: ${background}`);
  const id = `lab-${background}`;
  const lampPosition = standOn(440, 500, 830);
  lampPosition[1] -= 0.95;
  return {
    id, label: source.label, background: source.background,
    playerSpawn: [...source.playerSpawn], ground: { ...source.ground },
    walls: structuredClone(source.walls), interactions: [],
    npcs: (source.npcs ?? []).filter((npc) => ADVENTURE_CHARACTERS[npc.characterId])
      .map((npc) => ({ id: npc.id, name: npc.name, characterId: npc.characterId, position: [...npc.position], facing: npc.facing })),
    initialItems: source.initialItems?.map((entry) => ({
      ...structuredClone(entry), when: undefined, item: { ...structuredClone(entry.item), sceneId: id, canPickup: false },
    })),
    // Recortes reales de puerta, consola y cubo, separados como capa superpuesta
    // en este laboratorio para probar su radio de foco propio.
    overlays: settings.overlays ? source.overlays?.map((overlay) => ({ ...structuredClone(overlay), when: undefined, layer: "foreground" })) : [],
    lighting: settings.original ? undefined : {
      ambient: { color: "#b5cbeb", intensity: settings.ambient },
      lights: settings.lamp ? [{
        id: "lab-lamp", kind: "point", position: lampPosition,
        color: "#ffc376", intensity: 1.2, radius: 10,
      }] : [],
    },
    camera: settings.original ? undefined : { effects: { focus: { mode: "layers", ...CLEAR_FOCUS } } },
  };
}
