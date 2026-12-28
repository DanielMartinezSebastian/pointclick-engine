"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Box3, Matrix4, Ray, Vector3 } from "three";

import { useVisibleHotspots } from "@pointclick-engine/engine-renderer-r3f";
import { setRayFromCamera } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { GameSceneHotspot } from "@pointclick-engine/engine-core";

type CursorName = "hand" | "look";

const UI = "/assets/adventure/ui";

/**
 * Valores de `cursor` de mas a menos moderno: `image-set` con el @2x, el prefijo de WebKit y una
 * sola imagen, todos con la punta arriba a la izquierda (0 0) y `auto` de respaldo.
 */
export function cursorCandidates(name: CursorName): string[] {
  const x1 = `url("${UI}/cursor-${name}.png")`;
  const x2 = `url("${UI}/cursor-${name}@2x.png")`;
  return [
    `image-set(${x1} 1x, ${x2} 2x) 0 0, auto`,
    `-webkit-image-set(${x1} 1x, ${x2} 2x) 0 0, auto`,
    `${x1} 0 0, auto`,
  ];
}

/** Aplica el primer valor de `cursor` que el navegador acepta. */
function applyCursor(el: HTMLElement, name: CursorName): void {
  for (const value of cursorCandidates(name)) {
    el.style.cursor = "";
    el.style.cursor = value;
    if (el.style.cursor) return;
  }
}

const box = new Box3();
const local = new Ray();
const inverse = new Matrix4();
const hit = new Vector3();

/** Si el rayo toca la caja del hotspot (los NPCs ya vienen proyectados a hotspot). */
function rayHitsHotspot(ray: Ray, h: GameSceneHotspot): boolean {
  const [x, y, z] = h.position;
  const [hx, hy, hz] = h.halfSize;
  inverse.makeRotationY(h.rotationY ?? 0).setPosition(x, y, z).invert();
  local.copy(ray).applyMatrix4(inverse);
  box.min.set(-hx, -hy, -hz);
  box.max.set(hx, hy, hz);
  return local.intersectBox(box, hit) !== null;
}

/**
 * Cursor de /adventure (va en `canvasChildren`): la mano sobre el juego y la lupa sobre los
 * hotspots y NPCs visibles. El renderer no avisa del paso del puntero por un hotspot, asi que se
 * lanza un rayo desde el puntero contra sus cajas, una vez por frame y solo si el puntero se movio.
 */
export function AdventureCursor() {
  const { gl, camera, raycaster, pointer } = useThree();
  const hotspots = useVisibleHotspots();
  const current = useRef<CursorName | null>(null);
  const lastPointer = useRef({ x: NaN, y: NaN, count: -1 });

  useEffect(() => {
    const el = gl.domElement;
    applyCursor(el, "hand");
    current.current = "hand";
    return () => {
      el.style.cursor = "";
      current.current = null;
    };
  }, [gl]);

  useFrame(() => {
    const last = lastPointer.current;
    if (last.x === pointer.x && last.y === pointer.y && last.count === hotspots.length) return;
    lastPointer.current = { x: pointer.x, y: pointer.y, count: hotspots.length };
    setRayFromCamera(raycaster, pointer, camera);
    const over = hotspots.some((h) => rayHitsHotspot(raycaster.ray, h));
    const next: CursorName = over ? "look" : "hand";
    if (next !== current.current) {
      applyCursor(gl.domElement, next);
      current.current = next;
    }
  });

  return null;
}
