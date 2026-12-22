"use client";

import { useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ShaderMaterial } from "three";
import { useSceneStore } from "@pointclick-engine/engine-core";
import { getLivingTime } from "../scene/livingClock";
import { sampleSceneParticles } from "./particleSimulation";
import type { LightingQuality } from "./backgroundLights";

/** One draw call for every emitter; no texture or per-particle React objects. */
export function SceneParticleField({ quality }: { quality: LightingQuality }) {
  const emitters = useSceneStore((s) => s.scene.lighting?.particles);
  const resources = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(512 * 3), 3));
    geometry.setAttribute("tint", new BufferAttribute(new Float32Array(512 * 3), 3));
    geometry.setAttribute("mote", new BufferAttribute(new Float32Array(512 * 2), 2));
    geometry.setDrawRange(0, 0);
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { viewportHeight: { value: 1 } },
      vertexShader: `attribute vec3 tint; attribute vec2 mote; varying vec3 vTint; varying float vAlpha;
        uniform float viewportHeight;
        void main(){ vec4 eye = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * eye;
          float perspective = projectionMatrix[2][3] < 0. ? 1. / max(.1, -eye.z) : 1.;
          gl_PointSize = clamp(mote.x * projectionMatrix[1][1] * viewportHeight * .5 * perspective, 2., 80.);
          vTint = tint; vAlpha = mote.y; }`,
      fragmentShader: `varying vec3 vTint; varying float vAlpha;
        void main(){ float d = length(gl_PointCoord - .5) * 2.; if(d > 1.) discard;
          float core = 1. - smoothstep(.08, .3, d); float glow = pow(1. - d, 2.);
          gl_FragColor = vec4(vTint * (1. + core), vAlpha * (core * .6 + glow * .4));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    return { geometry, material, color: new Color() };
  }, []);
  useEffect(() => () => { resources.geometry.dispose(); resources.material.dispose(); }, [resources]);
  useFrame(({ gl, size }) => {
    const { geometry, material, color } = resources;
    const positions = geometry.getAttribute("position"), colors = geometry.getAttribute("tint"), motes = geometry.getAttribute("mote");
    const samples = sampleSceneParticles(emitters, getLivingTime());
    const visible = quality === "low" ? samples.filter((_, i) => i % 2 === 0) : samples;
    visible.forEach((p, i) => {
      color.set(p.emitter.color); positions.setXYZ(i, ...p.position); colors.setXYZ(i, color.r, color.g, color.b);
      motes.setXY(i, p.emitter.size, p.brightness);
    });
    positions.needsUpdate = colors.needsUpdate = motes.needsUpdate = true;
    geometry.setDrawRange(0, visible.length); material.uniforms.viewportHeight.value = size.height * gl.getPixelRatio();
  });
  return emitters?.length ? <points geometry={resources.geometry} material={resources.material} frustumCulled={false} renderOrder={4} /> : null;
}
