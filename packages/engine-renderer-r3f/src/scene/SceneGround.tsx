"use client";

import { Fragment, useMemo } from "react";
import { DoubleSide } from "three";

import { useSceneStore } from "@pointclick-engine/engine-core";

import { useGroundAreas } from "./useGroundAreas";
import { usePhysics, type PhysicsBox } from "../physics/backend";

const checkerVertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const checkerFragmentShader = /* glsl */`
  varying vec2 vUv;
  uniform float uCells;
  void main() {
    vec2 cell = floor(vUv * uCells);
    float checker = mod(cell.x + cell.y, 2.0);
    vec3 col = checker > 0.5 ? vec3(0.0, 1.0, 0.25) : vec3(0.0, 0.0, 0.0);
    float alpha = checker > 0.5 ? 0.28 : 0.04;
    gl_FragColor = vec4(col, alpha);
  }
`;

/** Depth of the plane that takes the clicks behind the floor: it reaches the top row of the frame. */
const CLICK_CATCHER_DEPTH = 80;

/** How far above `ground.y` the feet are (and a hair more, so that it shows in debug). */
const FEET_HEIGHT = 0.22;

const BORDER_HALF_HEIGHT = 3;
const BORDER_HALF_THICKNESS = 0.35;

export function SceneGround({
  onClickWorld,
  onHoverWorld,
  debug,
  depthNearZ,
  depthFarZ,
}: {
  onClickWorld: (x: number, z: number, y: number) => void;
  onHoverWorld?: (x: number, z: number) => void;
  debug: boolean;
  depthNearZ: number;
  depthFarZ: number;
}) {
  const ground = useSceneStore((s) => s.scene.ground);

  const width = ground.maxX - ground.minX;
  const depth = ground.maxZ - ground.minZ;
  const centerX = (ground.minX + ground.maxX) / 2;
  const centerZ = (ground.minZ + ground.maxZ) / 2;

  const segX = Math.round(width / 2);
  const segZ = Math.round(depth / 2);

  const gy = ground.y + 0.02;
  const t = 0.05;

  const { Solid } = usePhysics();
  // The floor and the four walls around it, relative to its centre.
  const boxes = useMemo<PhysicsBox[]>(() => {
    const halfWidth = width / 2 + BORDER_HALF_THICKNESS, halfDepth = depth / 2 + BORDER_HALF_THICKNESS;
    return [
      { halfSize: [width / 2, 0.2, depth / 2] },
      ...[-1, 1].flatMap((side): PhysicsBox[] => [
        { halfSize: [halfWidth, BORDER_HALF_HEIGHT, BORDER_HALF_THICKNESS], position: [0, BORDER_HALF_HEIGHT, side * halfDepth] },
        { halfSize: [BORDER_HALF_THICKNESS, BORDER_HALF_HEIGHT, halfDepth], position: [side * halfWidth, BORDER_HALF_HEIGHT, 0] },
      ]),
    ];
  }, [width, depth]);

  const areas = useGroundAreas();

  const cells = Math.max(segX, segZ);
  const checkerUniforms = useMemo(() => ({ uCells: { value: cells } }), [cells]);

  // Each floor mounts its own colliders: if they are reused on changing scene, the wall of the previous one can stay active.
  const groundKey = [ground.minX, ground.maxX, ground.minZ, ground.maxZ, ground.y].join();

  return (
    <Fragment key={groundKey}>
      <Solid position={[centerX, ground.y, centerZ]} boxes={boxes} friction={2.8}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerDown={(e) => {
            e.stopPropagation();
            onClickWorld(e.point.x, e.point.z, e.point.y);
          }}
          onPointerMove={(e) => {
            if (!onHoverWorld) return;
            onHoverWorld(e.point.x, e.point.z);
          }}
        >
          <planeGeometry args={[width, depth]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </Solid>

      {/*
       * With a walkable area, a click on what is painted behind the floor (walls, houses) counts too: the route leads to the foot of it. It only
       * takes the click, without colliding.
       */}
      {ground.walkable && (
        <mesh
          position={[centerX, ground.y, ground.minZ - CLICK_CATCHER_DEPTH / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerDown={(e) => {
            e.stopPropagation();
            onClickWorld(e.point.x, e.point.z, e.point.y);
          }}
        >
          <planeGeometry args={[width, CLICK_CATCHER_DEPTH]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Whatever is at another height takes the click where it is seen; in debug, every area is drawn. */}
      {areas.map(({ area, geometry }) => (area.height !== undefined || debug) && (
        <mesh
          key={area.id}
          geometry={geometry}
          position={[0, ground.y + FEET_HEIGHT, 0]}
          raycast={area.height === undefined ? () => null : undefined}
          onPointerDown={(e) => {
            e.stopPropagation();
            onClickWorld(e.point.x, e.point.z, e.point.y);
          }}
        >
          <meshBasicMaterial color={area.blocked ? "#ff3b3b" : area.onEnter ? "#ffd23b" : "#3bb8ff"} side={DoubleSide} transparent opacity={debug ? 0.35 : 0} depthWrite={false} />
        </mesh>
      ))}

      {debug && (
        <>
          <mesh position={[centerX, gy, centerZ]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <planeGeometry args={[width, depth, segX, segZ]} />
            <shaderMaterial
              vertexShader={checkerVertexShader}
              fragmentShader={checkerFragmentShader}
              uniforms={checkerUniforms}
              transparent
              depthWrite={false}
            />
          </mesh>
          <mesh position={[centerX, gy + 0.001, centerZ]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <planeGeometry args={[width, depth, segX, segZ]} />
            <meshBasicMaterial color="#00ff41" wireframe transparent opacity={0.45} depthWrite={false} />
          </mesh>

          <mesh position={[centerX, gy, ground.minZ]}><boxGeometry args={[width + t, t, t]} /><meshBasicMaterial color="#00ff88" /></mesh>
          <mesh position={[centerX, gy, ground.maxZ]}><boxGeometry args={[width + t, t, t]} /><meshBasicMaterial color="#00ff88" /></mesh>
          <mesh position={[ground.minX, gy, centerZ]}><boxGeometry args={[t, t, depth]} /><meshBasicMaterial color="#00ff88" /></mesh>
          <mesh position={[ground.maxX, gy, centerZ]}><boxGeometry args={[t, t, depth]} /><meshBasicMaterial color="#00ff88" /></mesh>

          <mesh position={[ground.minX, ground.y + 1.25, ground.minZ]}><boxGeometry args={[t, 2.5, t]} /><meshBasicMaterial color="#ffff00" /></mesh>
          <mesh position={[ground.maxX, ground.y + 1.25, ground.minZ]}><boxGeometry args={[t, 2.5, t]} /><meshBasicMaterial color="#ffff00" /></mesh>
          <mesh position={[ground.minX, ground.y + 1.25, ground.maxZ]}><boxGeometry args={[t, 2.5, t]} /><meshBasicMaterial color="#ffff00" /></mesh>
          <mesh position={[ground.maxX, ground.y + 1.25, ground.maxZ]}><boxGeometry args={[t, 2.5, t]} /><meshBasicMaterial color="#ffff00" /></mesh>

          <mesh position={[centerX, gy, depthNearZ]}><boxGeometry args={[width, t, t]} /><meshBasicMaterial color="#ff8800" /></mesh>
          <mesh position={[centerX, gy, depthFarZ]}><boxGeometry args={[width, t, t]} /><meshBasicMaterial color="#ff4400" /></mesh>
        </>
      )}
    </Fragment>
  );
}
