"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, PlaneGeometry, SRGBColorSpace, type ShaderMaterial, type Texture } from "three";
import {
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type AtmosphereState,
  type PlaneMask,
  type ScenePlane,
} from "@pointclick-engine/engine-core";
import {
  activeAtmospheres,
  atmosphereState,
  blendAtmosphere,
  getConditionContext,
  groupBit,
  unlitGroupBit,
  planeFocusRadius,
  planeGroups,
  planeParallaxShift,
  shadowCasters,
  visiblePlanes,
} from "@pointclick-engine/engine-core/advanced";

import { PackedTextureLoader } from "./imagePacks";
import type { LightingQuality } from "../lighting/backgroundLights";
import { BLUR_QUALITY, fullscreenBlurUv } from "../lighting/cameraEffects";
import { createLightingMaterial, syncLightCount, type SharedLightingUniforms } from "../lighting/lightingMaterial";
import { readFocus, useFocusActive } from "../lighting/useCameraFocus";
import { useShadowCount } from "../lighting/planeShadows";
import { lightingClock } from "../lighting/playerLight";
import { getCameraFollowOffset, planeRenderOrder } from "./cameraFollow";
import { advanceLivingTime, usePrefersReducedMotion } from "./livingClock";
import { overlayPlacement } from "./overlayAnimation";
import { createFlowMap, PlaneGlyphs } from "./PlaneGlyphs";

const NO_PLANES: ScenePlane[] = [];
/** Color sRGB [0, 1] a lineal (la curva de sRGB). */
const srgbToLinear = (c: readonly [number, number, number]): [number, number, number] =>
  c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
/** Constante de tiempo del fundido de la atmosfera (s): a ~1 s el cambio esta hecho al 95 %. */
const ATMOSPHERE_FADE_S = 0.33;
const FULL_FRAME: [number, number, number, number] = [0, 0, 1, 1];
/** Resolucion de la textura de un recorte (proporcion del fondo). */
const MASK_SIZE: [number, number] = [1024, 576];

/** Caja que se pinta de un plano: en el encuadre (normalizada, origen arriba) y en UV de su imagen. */
export interface PlaneBounds {
  frame: [number, number, number, number];
  uv: [number, number, number, number];
}

/**
 * Lo que hay que pintar de un plano (20.11): su `rect` recortado a la caja de su máscara, para no
 * sombrear fragmentos que la máscara descarta. Un plano de delante mueve su recorte con él: la caja
 * crece lo que puede desplazarse (`margin`, normalizado, por eje). Sin máscara, todo el `rect`.
 * `uv` = [u0, v0, u1, v1] con v hacia arriba, como las UV de la malla. Puro.
 */
export function planeBounds(plane: ScenePlane, margin: [number, number] = [0, 0]): PlaneBounds {
  const [rx, ry, rw, rh] = plane.rect ?? FULL_FRAME;
  let [x0, y0, x1, y1] = [rx, ry, rx + rw, ry + rh];
  if (plane.mask?.length) {
    const mx = plane.mask.map((p) => p[0]);
    const my = plane.mask.map((p) => p[1]);
    const [mx0, mx1] = [Math.min(...mx) - margin[0], Math.max(...mx) + margin[0]];
    const [my0, my1] = [Math.min(...my) - margin[1], Math.max(...my) + margin[1]];
    [x0, y0, x1, y1] = [Math.max(x0, mx0), Math.max(y0, my0), Math.min(x1, mx1), Math.min(y1, my1)];
    if (x1 <= x0 || y1 <= y0) [x0, y0, x1, y1] = [rx, ry, rx, ry];
  }
  const u = (fx: number) => (fx - rx) / rw;
  const v = (fy: number) => 1 - (fy - ry) / rh;
  return { frame: [x0, y0, x1 - x0, y1 - y0], uv: [u(x0), v(y1), u(x1), v(y0)] };
}

/** Geometría de `bounds` (frame en unidades del encuadre de `width` x `height`), con sus UV de la imagen. */
function boundsGeometry(bounds: PlaneBounds, width: number, height: number): PlaneGeometry {
  const [, , fw, fh] = bounds.frame;
  const geometry = new PlaneGeometry(Math.max(1e-4, fw * width), Math.max(1e-4, fh * height));
  const [u0, v0, u1, v1] = bounds.uv;
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  uv.needsUpdate = true;
  return geometry;
}

/** Planos visibles de la escena activa; se recalcula al cambiar el estado. */
export function useVisiblePlanes(): ScenePlane[] {
  const planes = useSceneStore((s) => s.scene.planes);
  const sceneId = useSceneStore((s) => s.sceneId);
  const flags = useWorldStateStore((s) => s.flags);
  const visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots);
  const placedItems = usePlacedItemsStateStore((s) => s.items);
  return useMemo(
    () =>
      planes?.length
        ? visiblePlanes(planes, { flags, inventory, placedItems, sceneId, visitedSceneIds })
        : NO_PLANES,
    [planes, flags, inventory, placedItems, sceneId, visitedSceneIds],
  );
}

/** Textura del recorte: el polígono en blanco sobre negro, con la orientacion de las imagenes. */
export function createPlaneMaskTexture(mask: PlaneMask): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = MASK_SIZE;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#fff";
  context.beginPath();
  mask.forEach(([x, y], i) => {
    const px = x * canvas.width;
    const py = y * canvas.height;
    if (i === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  });
  context.closePath();
  context.fill("evenodd");
  return new CanvasTexture(canvas);
}

/**
 * Planos de la escena (`scene.planes`, ADR-0015). Van dentro del plano del fondo, con su encuadre:
 * cada uno es su imagen (o el propio fondo, si no tiene) recortada por `mask`, desplazada cada
 * frame con el parallax de su `depth` y pintada en el orden de los pies (`planeRenderOrder`).
 * Usan la composicion de luz y foco del fondo, asi que las luces y el desenfoque siguen al plano.
 * No reciben clicks: lo que es clicable va en hotspots con `plane`.
 */
export function ScenePlaneMeshes({
  width,
  height,
  lighting,
  background,
  hasLighting = false,
  lightingQuality = "medium",
}: {
  width: number;
  height: number;
  /** Uniformes de luz del fondo (neutros si la escena no tiene `lighting`). */
  lighting: SharedLightingUniforms;
  /** Texturas del fondo, para los planos sin imagen. */
  background: { lit: Texture; dark: Texture | null; emissive: Texture | null };
  /** Si la escena tiene `lighting` (entonces cuentan `dark` y `emissive` de los planos). */
  hasLighting?: boolean;
  lightingQuality?: LightingQuality;
}) {
  const allPlanes = useSceneStore((s) => s.scene.planes) ?? NO_PLANES;
  const visible = useVisiblePlanes();
  const [textures, setTextures] = useState<Record<string, Texture>>({});

  // Imagen, version oscura, mascara emisiva y mapa de profundidad de cada plano (la emisiva y el
  // mapa son datos: sin sRGB).
  const imageKey = allPlanes.flatMap((p) => [p.image, p.dark, p.nightImage].filter((u): u is string => !!u)).join("\n");
  const emissiveKey = allPlanes.flatMap((p) => [p.emissive, p.depthMap].filter((u): u is string => !!u)).join("\n");
  useEffect(() => {
    const colorImages = new Set(imageKey ? imageKey.split("\n") : []);
    const images = [...new Set([...colorImages, ...(emissiveKey ? emissiveKey.split("\n") : [])])];
    const loader = new PackedTextureLoader();
    const loaded: Texture[] = [];
    let mounted = true;
    for (const image of images) {
      loader.load(
        image,
        (tex) => {
          if (!mounted) return tex.dispose();
          if (colorImages.has(image)) tex.colorSpace = SRGBColorSpace;
          loaded.push(tex);
          setTextures((prev) => ({ ...prev, [image]: tex }));
        },
        undefined,
        (err) => console.warn(`ScenePlaneMeshes: texture load error (${image})`, err),
      );
    }
    return () => {
      mounted = false;
      for (const tex of loaded) tex.dispose();
      setTextures({});
    };
  }, [imageKey, emissiveKey]);

  const masks = useMemo(() => {
    const out: Record<string, Texture> = {};
    for (const plane of allPlanes) {
      const tex = plane.mask ? createPlaneMaskTexture(plane.mask) : null;
      if (tex) out[plane.id] = tex;
    }
    return out;
  }, [allPlanes]);
  useEffect(() => () => {
    for (const tex of Object.values(masks)) tex.dispose();
  }, [masks]);

  // Capas vivas con flujo: su mapa (dirección y fuerza por texel).
  const flowMaps = useMemo(() => {
    const out: Record<string, Texture> = {};
    for (const plane of allPlanes) {
      if (plane.living?.flow) out[plane.id] = createFlowMap(plane.living.flow);
    }
    return out;
  }, [allPlanes]);
  useEffect(() => () => {
    for (const tex of Object.values(flowMaps)) tex.dispose();
  }, [flowMaps]);

  // Geometría de cada plano ajustada a su máscara (20.11). Un plano de delante mueve su recorte:
  // la caja crece lo que el seguimiento de cámara puede desplazarlo.
  const follow = useSceneStore((s) => s.scene.camera?.follow);
  const geometries = useMemo(() => {
    const out: Record<string, { geometry: PlaneGeometry; x: number; y: number }> = {};
    for (const plane of allPlanes) {
      const reach = plane.depth >= 0 ? Math.abs(plane.depth) : 0;
      const margin: [number, number] = [(reach * (follow?.x ?? 0)) / width, (reach * (follow?.y ?? 0)) / height];
      const bounds = planeBounds(plane, margin);
      const [fx, fy, fw, fh] = bounds.frame;
      out[plane.id] = {
        geometry: boundsGeometry(bounds, width, height),
        x: (fx + fw / 2 - 0.5) * width,
        y: (0.5 - fy - fh / 2) * height,
      };
    }
    return out;
  }, [allPlanes, follow, width, height]);
  useEffect(() => () => {
    for (const g of Object.values(geometries)) g.geometry.dispose();
  }, [geometries]);

  // Grupos (ADR-0016): el bit de cada plano para las luces con `groups`, y que grupos tienen
  // atmosfera (sus planos compilan ese paso del shader).
  const atmosphere = useSceneStore((s) => s.scene.atmosphere);
  const groups = useMemo(() => planeGroups(allPlanes), [allPlanes]);
  const atmosphereGroups = useMemo(() => new Set((atmosphere ?? []).map((a) => a.group)), [atmosphere]);
  // Estado de la atmosfera de cada grupo, fundido hacia el de la entrada activa.
  const atmosphereNow = useRef<Record<string, AtmosphereState>>({});

  // Sombras (ADR-0017): los planos que no van delante las reciben; un oclusor no se la hace a sí mismo.
  const shadows = useShadowCount(lightingQuality);
  const casters = useMemo(() => shadowCasters(allPlanes).map((p) => p.id), [allPlanes]);

  // Con el foco por capas activo, los materiales compilan el desenfoque (`blur`).
  const focusActive = useFocusActive();
  const materials = useMemo(() => {
    const out: Record<string, ShaderMaterial> = {};
    for (const plane of allPlanes) {
      const own = plane.image ? textures[plane.image] : null;
      if (plane.image && !own) continue;
      // Con mapa de profundidad, se espera a tenerlo: sin el, el plano se desplazaria entero.
      const depthMap = own && plane.depthMap ? textures[plane.depthMap] ?? null : null;
      if (own && plane.depthMap && !depthMap) continue;
      const hasAtmosphere = !!plane.group && atmosphereGroups.has(plane.group);
      const night = hasAtmosphere && own && plane.nightImage ? textures[plane.nightImage] ?? null : null;
      if (hasAtmosphere && own && plane.nightImage && !night) continue;
      // Con luz en la escena, la imagen del plano usa sus propias capas oscura y emisiva (si
      // las tiene); un plano recortado del fondo, las del fondo.
      const lit = hasLighting;
      // Un plano con imagen a la profundidad del fondo y sin version oscura propia es arte del
      // fondo (un estado recortado): usa la version oscura del fondo en su sitio del encuadre.
      const ownDark = lit && plane.dark ? textures[plane.dark] ?? null : null;
      const borrowDark = !!own && !plane.dark && plane.depth === 0 && !!background.dark;
      out[plane.id] = createLightingMaterial(lighting, {
        lit: own ?? background.lit,
        darkFromFrame: borrowDark,
        dark: own ? (borrowDark ? background.dark : ownDark) : background.dark,
        emissive: own ? (lit && plane.emissive ? textures[plane.emissive] ?? null : null) : background.emissive,
        transparent: true,
        rect: plane.rect,
        mask: masks[plane.id] ?? null,
        flow: flowMaps[plane.id] ?? null,
        depthMap,
        atmosphere: hasAtmosphere,
        night,
        // Sin luz (`receivesLight: false`): un bit que ninguna luz tiene; solo el ambiente.
        groupBit: plane.receivesLight === false ? unlitGroupBit(groups) : groupBit(plane.group, groups),
        shadows: plane.depth <= 0 ? shadows : 0,
        shadowSkip: casters.indexOf(plane.id),
        blur: focusActive,
        baseZ: plane.baseZ,
      });
    }
    return out;
  }, [allPlanes, textures, masks, flowMaps, lighting, hasLighting, focusActive, background.lit, background.dark, background.emissive, groups, atmosphereGroups, shadows, casters]);
  useEffect(() => () => {
    for (const m of Object.values(materials)) m.dispose();
  }, [materials]);

  const reducedMotion = usePrefersReducedMotion();
  useFrame((_, delta) => {
    // Atmosfera por grupo: la entrada activa (`when`), con fundido desde el estado de antes.
    const states = atmosphereNow.current;
    if (atmosphereGroups.size) {
      const active = activeAtmospheres(atmosphere, getConditionContext());
      const k = 1 - Math.exp(-Math.max(0, delta) / ATMOSPHERE_FADE_S);
      for (const group of atmosphereGroups) {
        const target = atmosphereState(active[group]);
        const now = states[group];
        states[group] = now ? blendAtmosphere(now, target, k) : target;
      }
    }
    // Tiempo de las capas vivas: quieto con movimiento reducido o con la pestaña oculta.
    const t = advanceLivingTime(lightingClock().now(), !reducedMotion && !document.hidden) / 1000;
    const offset = getCameraFollowOffset();
    const focus = focusActive ? readFocus() : null;
    const blur = BLUR_QUALITY[lightingQuality];
    for (const plane of visible) {
      const material = materials[plane.id];
      if (!material) continue;
      syncLightCount(material);
      const [sx, sy] = planeParallaxShift(plane.depth, offset);
      // El contenido se desplaza en UV de su malla (que mide `rect`); el recorte, en UV del encuadre.
      const [, , rw, rh] = plane.rect ?? FULL_FRAME;
      material.uniforms.uContentShift.value.set(sx / (width * rw), sy / (height * rh));
      // Un plano de detras se ve por un hueco del fondo: el recorte no se mueve con el.
      if (plane.depth < 0) material.uniforms.uClipShift.value.set(0, 0);
      else material.uniforms.uClipShift.value.set(sx / width, sy / height);
      const [u, v] = fullscreenBlurUv(planeFocusRadius(plane, focus));
      material.uniforms.uBlur.value.set(u, v);
      material.uniforms.uBlurTaps.value = blur.taps;
      material.uniforms.uBlurBias.value = blur.bias;
      const state = plane.group ? states[plane.group] : undefined;
      if (state && material.defines.HAS_ATMOSPHERE !== undefined) {
        const u = material.uniforms;
        // El shader mezcla en espacio lineal (las texturas sRGB llegan ya convertidas): los colores
        // de la escena, que son sRGB, se pasan a lineal; si no, la niebla pesa de mas en lo oscuro.
        u.uFogColor.value.set(...srgbToLinear(state.fogColor));
        u.uFogParams.value.set(state.fogDensity, state.fogNear, state.fogFar);
        u.uTint.value.set(...srgbToLinear(state.tintColor), state.tintStrength);
        u.uGrade.value.set(state.exposure, state.saturation, state.night);
        u.uPlaneDepth.value = plane.depth;
      }
      const flow = plane.living?.flow;
      if (flow) {
        material.uniforms.uFlowPhase.value = t * flow.speed * 0.12;
        material.uniforms.uFlowPulse.value = (flow.pulse ?? 0) * Math.sin(t * 1.7);
      }
    }
  });

  return (
    <>
      {visible.map((plane) => {
        const material = materials[plane.id];
        if (!material) return null;
        const index = allPlanes.indexOf(plane);
        const shape = geometries[plane.id];
        if (!shape) return null;
        // Los glifos se colocan respecto al `rect` del plano, no a la caja que se pinta.
        const placement = overlayPlacement(plane.rect, width, height);
        return (
          <group key={plane.id}>
            <mesh
              position={[shape.x, shape.y, 0.02 + index * 0.001]}
              renderOrder={planeRenderOrder(plane, index)}
              frustumCulled={false}
              raycast={() => null}
            >
              <primitive object={shape.geometry} attach="geometry" />
              <primitive object={material} attach="material" />
            </mesh>
            {plane.living?.glyphs && (
              <group position={[placement.x, placement.y, 0.02 + index * 0.001]}>
                <PlaneGlyphs plane={plane} width={width} height={height} renderOrder={planeRenderOrder(plane, index) + 0.0001} />
              </group>
            )}
          </group>
        );
      })}
    </>
  );
}
