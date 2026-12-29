"use client";

import { useThree } from "@react-three/fiber";
import { useRef } from "react";
import { NoToneMapping, Vector3, type Mesh, type MeshBasicMaterial, type PlaneGeometry } from "three";
import { useSceneStore, type ScenePixelArt } from "@pointclick-engine/engine-core";
import { depthRatioAt } from "@pointclick-engine/engine-core/advanced";
import { useFrame, useLayoutEffect } from "../game";

/** Prioridad de `useFrame`: tras todas las fases del motor (la última, −0,5) y sin tomar el render. */
const AFTER_ENGINE = -0.25;
const now = new Vector3(), ndc = new Vector3(), target = new Vector3(), a = new Vector3(), b = new Vector3();

/** `view`: cámara y tamaño con los que se midió; `base`, la escala que puso el motor antes del ajuste. */
interface Entry { offset: Vector3; lastY: number; scaledFrom: number; feetShift: number; ratio: number; view: string; base: [number, number] }

/**
 * Arte de píxel (`GameScene.pixelArt`) para el jugador y los NPCs: tras el movimiento y la animación de cada
 * fotograma, lleva cada sprite (`pointclick-character`) a su tamaño de textura (un texel = un píxel del fondo;
 * sin el escorzo de la cámara, que en ancho no compensa la escala por profundidad) con los pies donde los
 * dejó el motor, y lo alinea a la rejilla de píxeles del juego. Solo cambia lo que se dibuja: cuerpo, física
 * y recorrido no se tocan. Con `depthScaled`, el tamaño de textura es el del primer término y encoge con la sala.
 */
export function PixelArtCharacters() {
  const pixelArt = useSceneStore((s) => s.scene.pixelArt);
  return pixelArt ? <PixelArtSnap pixelArt={pixelArt} /> : null;
}

function PixelArtSnap({ pixelArt }: { pixelArt: ScenePixelArt }) {
  const { scene, camera, size } = useThree();
  const entries = useRef(new Map<Mesh, Entry>());
  // Cada color, como se pintó: la corrección de tono es para escenas iluminadas. Si solo la llevara el fondo, un dibujo con un trozo
  // de fondo pegado enseñaría sus bordes.
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => {
    const before = gl.toneMapping;
    gl.toneMapping = NoToneMapping;
    return () => { gl.toneMapping = before; };
  }, [gl]);

  useFrame(() => {
    const [frameW, frameH] = pixelArt.frame;
    const [sx, sy] = pixelArt.scale;
    // Píxeles del canvas por píxel del fondo (la cámara encaja el alto) y origen del fondo en el canvas.
    const k = size.height / frameH;
    const originX = (size.width - frameW * k) / 2;
    const cellX = sx * k, cellY = sy * k;

    const map = entries.current;
    for (const mesh of map.keys()) if (!mesh.parent) map.delete(mesh);
    scene.traverse((o) => {
      if (o.name === "pointclick-character" && !map.has(o as Mesh)) map.set(o as Mesh, { offset: new Vector3(), lastY: Number.NaN, scaledFrom: Number.NaN, feetShift: 0, ratio: 1, view: "", base: [1, 1] });
    });

    // Un NPC de escala fija solo se mide una vez: si la cámara aún no estaba encuadrada, hay que repetirlo.
    const view = [size.width, size.height, ...camera.projectionMatrix.elements, ...camera.quaternion.toArray()].join();
    for (const [mesh, entry] of map) {
      // Deshace el ajuste anterior; la altura solo si sigue la que dejamos (el motor la fija en cada fotograma).
      mesh.position.x -= entry.offset.x;
      mesh.position.z -= entry.offset.z;
      if (mesh.position.y === entry.lastY) mesh.position.y -= entry.offset.y;

      const geometry = mesh.geometry as PlaneGeometry;
      const image = (mesh.material as MeshBasicMaterial).map?.image as { width?: number; height?: number } | undefined;
      if ((entry.scaledFrom !== mesh.scale.x || entry.view !== view) && geometry.parameters && image?.width && image.height) {
        if (entry.scaledFrom === mesh.scale.x) mesh.scale.set(entry.base[0], entry.base[1], mesh.scale.z);
        else entry.base = [mesh.scale.x, mesh.scale.y];
        entry.view = view;
        entry.ratio = pixelArt.depthScaled ? depthRatioAt(useSceneStore.getState().scene.depthScale, mesh.getWorldPosition(now).z, now.x) : 1;
        // Tamaño en pantalla del plano, medido proyectando sus bordes, frente al de su textura.
        const { width, height } = geometry.parameters;
        mesh.updateWorldMatrix(true, false);
        const span = (p: Vector3, q: Vector3) => {
          const pa = mesh.localToWorld(p).project(camera), pb = mesh.localToWorld(q).project(camera);
          return [(Math.abs(pb.x - pa.x) / 2) * size.width, (Math.abs(pb.y - pa.y) / 2) * size.height] as const;
        };
        const shownW = span(a.set(-width / 2, 0, 0), b.set(width / 2, 0, 0))[0];
        const shownH = span(a.set(0, -height / 2, 0), b.set(0, height / 2, 0))[1];
        const oldY = mesh.scale.y;
        mesh.scale.x *= (image.width * k * entry.ratio) / shownW;
        mesh.scale.y *= (image.height * k * entry.ratio) / shownH;
        // Los pies (borde inferior del plano) no se mueven.
        entry.feetShift = ((mesh.scale.y - oldY) * height) / 2;
        entry.scaledFrom = mesh.scale.x;
      }

      // Rejilla: la esquina superior izquierda del sprite al píxel del juego más cercano (vale para cualquier
      // tamaño, par o impar); el centro se mueve con ella.
      const feetShift = entry.feetShift;
      mesh.position.y += feetShift;
      mesh.updateWorldMatrix(true, false);
      mesh.getWorldPosition(now);
      ndc.copy(now).project(camera);
      const px = ((ndc.x + 1) / 2) * size.width, py = ((1 - ndc.y) / 2) * size.height;
      const halfW = ((image?.width ?? 0) * k * entry.ratio) / 2, halfH = ((image?.height ?? 0) * k * entry.ratio) / 2;
      const snappedX = Math.round((px - halfW - originX) / cellX) * cellX + originX + halfW;
      const snappedY = Math.round((py - halfH) / cellY) * cellY + halfH;
      target.set((snappedX / size.width) * 2 - 1, 1 - (snappedY / size.height) * 2, ndc.z).unproject(camera);
      now.copy(ndc).unproject(camera);
      entry.offset.subVectors(target, now);
      mesh.position.add(entry.offset);
      entry.offset.y += feetShift;
      entry.lastY = mesh.position.y;
    }
  }, AFTER_ENGINE);

  return null;
}
