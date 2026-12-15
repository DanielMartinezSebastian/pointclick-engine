import type { GameSceneConfig, ScenePlane } from "@pointclick-engine/engine-core";
import { buildPlanesScene, PLANES_SETTINGS } from "../../app/lab/planes/planesModel";
import { groupsOf } from "./model";

/** Pasillo de respaldo, con el arte exterior disponible o sus planos provisionales originales. */
export function fallbackScene(hasArt: boolean): GameSceneConfig {
  const scene = buildPlanesScene({ ...PLANES_SETTINGS, living: false, fog: true, fogDensity: 0 });
  scene.id = "exterior-sample";
  if (hasArt) {
    const hall = scene.planes!.find((p) => p.id === "hall")!;
    const layers: ScenePlane[] = [
      { ...hall, id: "sample-sky", image: "/lab/exterior/assets?image=day", depth: -.9, rect: [.28, .05, .5, .5] },
      { ...hall, id: "sample-mountains", group: "exterior-far", image: "/assets/adventure/background/bg-window-mountains.png", depth: -.65, rect: [.28, .05, .5, .5] },
      { ...hall, id: "sample-skyline", image: "/assets/adventure/background/bg-window-skyline.png", depth: -.35, rect: [.28, .12, .5, .5] },
    ];
    scene.planes = [...layers, ...scene.planes!.filter((p) => p.id !== "hall")];
    scene.atmosphere = [{ group: "exterior" }, { group: "exterior-far" }];
  }
  return scene;
}
export function exteriorCatalog(scenes: GameSceneConfig[], hasArt: boolean): GameSceneConfig[] {
  const real = scenes.filter((s) => groupsOf(s).length);
  return real.length ? real : [fallbackScene(hasArt)];
}
