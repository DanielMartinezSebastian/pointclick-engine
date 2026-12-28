"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DataTexture,
  InstancedBufferAttribute,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  type InstancedMesh,
} from "three";
import { type LivingFlow, type ScenePlane } from "@pointclick-engine/engine-core";
import {
  DEFAULT_GLYPH_CHARSET,
  DEFAULT_GLYPH_COLOR,
  glyphAt,
  glyphCount,
  nearestOnPolyline,
  parseHexColor,
  planeParallaxShift,
  pointInPolygon,
} from "@pointclick-engine/engine-core/advanced";

import { getCameraFollowOffset } from "./cameraFollow";
import { getLivingTime } from "./livingClock";

/** Lado del mapa de flujo de una ruta (texels). */
const FLOW_MAP_SIZE = 128;

/**
 * Mapa de flujo de una capa viva (como el del prototipo de /lab/magma): por texel, rg = dirección
 * de la ruta más cercana en UV (v hacia arriba) y b = fuerza, 1 en el eje del cauce y 0 a 0.7 de
 * su ancho. Sin ruta, un texel con `direction` y fuerza 1 en todo el plano.
 */
export function createFlowMap(flow: LivingFlow): DataTexture {
  if (!flow.path) {
    const [dx, dy] = flow.direction ?? [1, 0];
    const len = Math.hypot(dx, dy) || 1;
    const texture = new DataTexture(new Uint8Array([((dx / len) * 0.5 + 0.5) * 255, ((-dy / len) * 0.5 + 0.5) * 255, 255, 255]), 1, 1);
    texture.needsUpdate = true;
    return texture;
  }
  const size = FLOW_MAP_SIZE;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Fila 0 = abajo (v = 0): el punto normalizado tiene el origen arriba.
      const f = nearestOnPolyline(flow.path, [(x + 0.5) / size, 1 - (y + 0.5) / size]);
      const i = (y * size + x) * 4;
      pixels[i] = (f.tangent[0] * 0.5 + 0.5) * 255;
      pixels[i + 1] = (-f.tangent[1] * 0.5 + 0.5) * 255;
      pixels[i + 2] = Math.max(0, 1 - f.distance / Math.max(0.001, f.width * 0.7)) * 255;
      pixels[i + 3] = 255;
    }
  }
  const texture = new DataTexture(pixels, size, size);
  texture.needsUpdate = true;
  return texture;
}

/** Atlas de una fila con los caracteres de `charset`, generado en el cliente. */
function createGlyphAtlas(charset: string): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64 * charset.length;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.font = "bold 42px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  [...charset].forEach((c, i) => ctx.fillText(c, i * 64 + 32, 32));
  return new CanvasTexture(canvas);
}

const glyphVertex = /* glsl */ `
  attribute float cell;
  attribute float brightness;
  uniform float uCells;
  varying vec2 vUv;
  varying float vGlow;
  void main() {
    vUv = vec2((uv.x + cell) / uCells, uv.y);
    vGlow = brightness;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const glyphFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vGlow;
  void main() {
    vec4 c = texture2D(uAtlas, vUv);
    gl_FragColor = vec4(uColor * vGlow, c.a);
  }
`;

const dummy = new Object3D();

/**
 * Corriente de caracteres de un plano vivo (`living.glyphs`), instanciada sobre el plano: cada
 * frame coloca cada glifo con `glyphAt` en el tiempo vivo (`getLivingTime`) y el desplazamiento
 * de parallax del plano. Los que se salen del recorte (`mask`) no se pintan. Va dentro de la malla
 * del plano (mismas coordenadas) y se pinta justo encima de ella, con mezcla aditiva.
 */
export function PlaneGlyphs({
  plane,
  width,
  height,
  renderOrder,
}: {
  plane: ScenePlane;
  width: number;
  height: number;
  renderOrder: number;
}) {
  const glyphs = plane.living!.glyphs!;
  const charset = glyphs.charset || DEFAULT_GLYPH_CHARSET;
  const count = glyphCount(glyphs);
  const meshRef = useRef<InstancedMesh | null>(null);
  // Última colocación: si ni el tiempo vivo ni la cámara han cambiado, no se recalcula (20.11).
  const last = useRef<{ t: number; ox: number; oy: number } | null>(null);

  const { geometry, material } = useMemo(() => {
    const geom = new PlaneGeometry(1, 1);
    const cells = new Float32Array(count);
    const brightness = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const g = glyphAt(glyphs, i, 0);
      cells[i] = g.cell;
      brightness[i] = g.brightness;
    }
    geom.setAttribute("cell", new InstancedBufferAttribute(cells, 1));
    geom.setAttribute("brightness", new InstancedBufferAttribute(brightness, 1));
    const [r, g, b] = parseHexColor(glyphs.color ?? DEFAULT_GLYPH_COLOR) ?? [1, 0.79, 0.25];
    const mat = new ShaderMaterial({
      vertexShader: glyphVertex,
      fragmentShader: glyphFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uAtlas: { value: createGlyphAtlas(charset) },
        uCells: { value: charset.length },
        uColor: { value: new Color(r, g, b) },
      },
    });
    return { geometry: geom, material: mat };
  }, [glyphs, charset, count]);
  useEffect(() => {
    last.current = null;
  }, [geometry]);
  useEffect(() => () => {
    geometry.dispose();
    (material.uniforms.uAtlas.value as CanvasTexture | null)?.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = getLivingTime();
    const offset = getCameraFollowOffset();
    const prev = last.current;
    if (prev && prev.t === t && prev.ox === offset[0] && prev.oy === offset[1]) return;
    last.current = { t, ox: offset[0], oy: offset[1] };
    const [sx, sy] = planeParallaxShift(plane.depth, offset);
    // La ruta va en coordenadas de la imagen; la malla del plano mide `rect` del encuadre.
    const [rx, ry, rw, rh] = plane.rect ?? [0, 0, 1, 1];
    const meshW = width * rw;
    const meshH = height * rh;
    for (let i = 0; i < count; i++) {
      const g = glyphAt(glyphs, i, t);
      const frame: [number, number] = [rx + g.point[0] * rw, ry + g.point[1] * rh];
      // Donde se ve: el contenido desplazado; el recorte de un plano de detrás no se mueve.
      const seen: [number, number] = plane.depth < 0 ? [frame[0] + sx / width, frame[1] - sy / height] : frame;
      const visible = !plane.mask || pointInPolygon(seen, plane.mask);
      const h = visible ? g.size * meshH : 0;
      dummy.position.set((g.point[0] - 0.5) * meshW + sx, (0.5 - g.point[1]) * meshH + sy, 0.001);
      dummy.scale.set(h * 0.58, h, 1);
      dummy.rotation.z = Math.atan2(-g.tangent[1], g.tangent[0]) * 0.15;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (count === 0) return null;
  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      frustumCulled={false}
      renderOrder={renderOrder}
      raycast={() => null}
    />
  );
}
