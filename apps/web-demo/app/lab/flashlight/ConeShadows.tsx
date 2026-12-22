"use client";
import { useEffect, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { Mesh, ShaderMaterial, TextureLoader, Vector3 } from "three";
import { getGameRuntime, useSceneStore } from "@pointclick-engine/engine-core";
import { PANEL, type Settings } from "../../../lab-content/flashlight/scene";
import { SHADOW_GLSL } from "../../../lab-content/flashlight/shadows";
import type { Attachment } from "./HandheldSprite";
import { lightSlots } from "../../../lab-content/flashlight/lightSlots";
import type { Quality } from "../../../lab-content/flashlight/model";

type Entry = { original: ShaderMaterial; material: ShaderMaterial; count: string };
/** Clones locales con uniformes nativos compartidos: la luz sigue siendo la del engine. */
export default function ConeShadows({ settings, getPose, quality }: { settings: Settings; quality: Quality; getPose: () => Attachment | null }) {
  const panel = useLoader(TextureLoader, PANEL), entries = useRef(new Map<Mesh, Entry>());
  useEffect(() => {
    const records = entries.current;
    return () => { for (const [mesh, entry] of records) { if (mesh.material === entry.material) mesh.material = entry.original; entry.material.dispose(); } records.clear(); };
  }, []);
  useFrame(({ scene }) => {
    scene.traverse((node) => {
      if (!(node instanceof Mesh) || !(node.material instanceof ShaderMaterial)) return;
      let entry = entries.current.get(node);
      if (entry && node.material !== entry.material) { entry.material.dispose(); entries.current.delete(node); entry = undefined; }
      const source = node.material;
      if (!entry && source.uniforms.uLit && source.uniforms.uLightParams && !source.userData.labConeShadow) {
        const material = source.clone();
        material.uniforms = { ...source.uniforms,
          uLabPanelMap: { value: panel }, uLabTorchWorld: { value: new Vector3() }, uLabBounceWorld: { value: new Vector3() },
          uLabBodyZ: { value: 0 }, uLabPanelEnabled: { value: 1 },
          uLabTorchIndex: { value: -1 }, uLabBounceIndex: { value: -1 },
          uLabIsPanel: { value: ((source.uniforms.uLit.value.image as HTMLImageElement)?.src ?? "").includes(PANEL) ? 1 : 0 },
        };
        const marker = "sum += uLightColors[i] * a;";
        if (!source.fragmentShader.includes(marker)) throw new Error("El shader de luz cambió: no se puede instalar la oclusión local del lab");
        material.fragmentShader = source.fragmentShader.replace("void main() {", "uniform int uLabTorchIndex; uniform int uLabBounceIndex;\n" + SHADOW_GLSL + "\nvoid main() {").replace(marker,
          "if(i==uLabTorchIndex) a*=labShadow(sceneUv,uLabTorchWorld); if(i==uLabBounceIndex) a*=labShadow(sceneUv,uLabBounceWorld);\n" + marker);
        material.userData.labConeShadow = true;
        entry = { original: source, material, count: "" }; entries.current.set(node, entry); node.material = material;
      }
      if (!entry) return;
      const { original, material } = entry;
      const count = String(original.defines.LIGHT_COUNT);
      if (entry.count !== count) { material.defines = { ...original.defines }; material.needsUpdate = true; entry.count = count; }
      const state = useSceneStore.getState(), pose = getPose();
      const torch = getGameRuntime()?.getPlayerLight(), slots = lightSlots(torch, state.scene.lighting?.lights ?? [], quality);
      material.uniforms.uLabTorchIndex.value = torch ? slots.indexOf(torch.id) : -1;
      material.uniforms.uLabBounceIndex.value = slots.indexOf("hand-bounce");
      if (pose) material.uniforms.uLabTorchWorld.value.set(...pose.tip);
      const bounce = state.scene.lighting?.lights?.find((l) => l.id === "hand-bounce");
      if (bounce) material.uniforms.uLabBounceWorld.value.set(...bounce.position);
      material.uniforms.uLabBodyZ.value = state.playerPosition[2];
      material.uniforms.uLabPanelEnabled.value = settings.shadows && settings.panel ? 1 : 0;
    });
    for (const [node, entry] of entries.current) if (!node.parent) { entry.material.dispose(); entries.current.delete(node); }
  });
  return null;
}
