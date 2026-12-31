"use client";
import { useEffect, useMemo, useState } from "react";
import { registerScene, useSceneStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { editorAsked } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ADVENTURE_CONTENT } from "../../adventure-content";
import { flashlightPlayerLight } from "../../adventure-content/flashlight";
import { adventureCharacter, ADVENTURE_SURFACE } from "../../adventure-content/lighting";
import { applyRig } from "../../adventure-content/lighting-rig";
import { LIGHTING_APPLIED_EVENT, LIGHTING_PUBLISHED_PREFIX, readPublishedRig } from "../lib/lightingOverrides";

export function publishedAdventureScenes() {
  return ADVENTURE_CONTENT.scenes.map((source) => { const rig = readPublishedRig(source); return rig ? applyRig(source, rig) : source; });
}
/** Visual updates preserve actor position, story conditions, inventory and save state. */
export function useAdventureLighting(runtime: GameRuntime) {
  const [surface, setSurface] = useState(ADVENTURE_SURFACE);
  useEffect(() => {
    // While it is edited, what is seen is what is being done to it, and not what the light tuner left.
    if (editorAsked(window.location.search)) return;
    let activeId = "";
    const apply = () => {
      const current = useSceneStore.getState(), source = ADVENTURE_CONTENT.scenes.find((s) => s.id === current.sceneId);
      if (!source) return;
      const rig = readPublishedRig(source), scene = rig ? applyRig(source, rig) : source;
      activeId = current.sceneId;
      const light = runtime.getPlayerLight();
      if (light) {
        for (const key of Object.keys(light)) delete (light as unknown as Record<string, unknown>)[key];
        Object.assign(light, structuredClone(rig?.playerLight ?? flashlightPlayerLight));
      }
      setSurface(rig?.characterSurface ?? ADVENTURE_SURFACE);
      const visual = toRuntimeScene(scene);
      useSceneStore.setState({ scene: { ...current.scene, lighting: visual.lighting, planes: visual.planes, depthScale: visual.depthScale } });
    };
    const refresh = () => { publishedAdventureScenes().forEach(registerScene); apply(); };
    const storage = (event: StorageEvent) => { if (!event.key || event.key.startsWith(LIGHTING_PUBLISHED_PREFIX)) refresh(); };
    const off = useSceneStore.subscribe((s) => { if (s.sceneId !== activeId) apply(); });
    refresh(); window.addEventListener("storage", storage); window.addEventListener(LIGHTING_APPLIED_EVENT, refresh);
    return () => { off(); window.removeEventListener("storage", storage); window.removeEventListener(LIGHTING_APPLIED_EVENT, refresh); };
  }, [runtime]);
  return useMemo(() => adventureCharacter(surface), [surface]);
}
