"use client";

import { useThree } from "@react-three/fiber";
import { WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";
import { useRef } from "react";
import { NoToneMapping, Vector3, type Mesh, type MeshBasicMaterial, type PlaneGeometry } from "three";
import { useSceneStore, type ScenePixelArt } from "@pointclick-engine/engine-core";
import { depthRatioAt } from "@pointclick-engine/engine-core/advanced";
import { useFrame, useLayoutEffect } from "../game";

/** Priority of `useFrame`: after every phase of the engine (the last one, −0.5) and without taking over the render. */
const AFTER_ENGINE = -0.25;
const now = new Vector3(), ndc = new Vector3(), target = new Vector3(), a = new Vector3(), b = new Vector3();

/** `view`: camera and size it was measured with; `base`, the scale the engine set before the adjustment. */
interface Entry { offset: Vector3; lastY: number; scaledFrom: number; feetShift: number; ratio: number; view: string; base: [number, number] }

/**
 * Pixel art (`GameScene.pixelArt`) for the player and the NPCs: after the movement and the animation of each frame, it takes each sprite
 * (`pointclick-character`) to the size of its texture (one texel = one pixel of the background; without the foreshortening of the camera, which
 * across does not make up for the scale by depth) with the feet (`CharacterClip.foot`) where the engine left them, and aligns it to the pixel grid of the game. Only what is
 * drawn changes: body, physics and route are left alone. With `depthScaled`, the size of the texture is that of the foreground, and it shrinks with
 * the room.
 */
export function PixelArtCharacters() {
  const pixelArt = useSceneStore((s) => s.scene.pixelArt);
  return pixelArt ? <PixelArtSnap pixelArt={pixelArt} /> : null;
}

function PixelArtSnap({ pixelArt }: { pixelArt: ScenePixelArt }) {
  const { scene, camera, size } = useThree();
  const entries = useRef(new Map<Mesh, Entry>());
  // Each colour, as it was painted: tone mapping is for lit scenes. If only the background had it, a drawing with a bit of background stuck to it
  // would show its edges.
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => {
    const before = gl.toneMapping;
    gl.toneMapping = NoToneMapping;
    return () => { gl.toneMapping = before; };
  }, [gl]);

  useFrame(() => {
    const [frameW, frameH] = pixelArt.frame;
    const [sx, sy] = pixelArt.scale;
    // Canvas pixels per pixel of the background (the camera fits the height) and origin of the background on the canvas.
    // While the camera follows someone, it comes closer than the whole background (`followViewHeight`).
    const following = useSceneStore.getState().scene.camera?.follow !== undefined;
    const k = following ? (camera.zoom * WORLD_VIEW_HEIGHT) / frameH : size.height / frameH;
    const originX = (size.width - frameW * k) / 2;
    const cellX = sx * k, cellY = sy * k;

    const map = entries.current;
    for (const mesh of map.keys()) if (!mesh.parent) map.delete(mesh);
    scene.traverse((o) => {
      if (o.name === "pointclick-character" && !map.has(o as Mesh)) map.set(o as Mesh, { offset: new Vector3(), lastY: Number.NaN, scaledFrom: Number.NaN, feetShift: 0, ratio: 1, view: "", base: [1, 1] });
    });

    // An NPC with a fixed scale is only measured once: if the camera was not framed yet, it has to be done again.
    const view = [size.width, size.height, ...camera.projectionMatrix.elements, ...camera.quaternion.toArray()].join();
    for (const [mesh, entry] of map) {
      // Undoes the previous adjustment; the height only if it is still the one we left (the engine sets it on every frame).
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
        // Size of the plane on the screen, measured by projecting its edges, against that of its texture.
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
        // The feet (the lower edge of the plane) do not move.
        entry.feetShift = ((mesh.scale.y - oldY) * height) / 2;
        entry.scaledFrom = mesh.scale.x;
      }

      // Grid: the top left corner of the sprite goes to the closest pixel of the game (it works for any size, even or odd); the centre moves with it.
      const feetShift = entry.feetShift;
      mesh.position.y += feetShift;
      mesh.updateWorldMatrix(true, false);
      mesh.getWorldPosition(now);
      ndc.copy(now).project(camera);
      const px = ((ndc.x + 1) / 2) * size.width, py = ((1 - ndc.y) / 2) * size.height;
      const foot = ((mesh.userData.foot as number | undefined) ?? 0) * k * entry.ratio;
      const halfW = ((image?.width ?? 0) * k * entry.ratio) / 2, halfH = ((image?.height ?? 0) * k * entry.ratio) / 2;
      const snappedX = Math.round((px - halfW - originX) / cellX) * cellX + originX + halfW;
      const snappedY = Math.round((py + foot - halfH) / cellY) * cellY + halfH;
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
