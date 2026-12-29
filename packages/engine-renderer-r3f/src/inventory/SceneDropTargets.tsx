"use client";

import { useMemo, useRef } from "react";

import { usePhysics } from "../physics/backend";
import type {
  GameSceneInteractionFull,
  InventoryStackState,
} from "@pointclick-engine/engine-core";
import { useEffect } from "../game";

/** Drop target: the interaction of the core plus the visual flag `invisible`. */
export type SceneDropTargetInteraction = GameSceneInteractionFull & {
  invisible?: boolean;
};
type SceneInteraction = SceneDropTargetInteraction;

export type DraggedInventoryPayload = {
  stack: InventoryStackState;
  fromSlotIndex: number;
};

export type SceneDropTargetsProps = {
  targets: SceneInteraction[];
  draggedStack: DraggedInventoryPayload | null;
  onDropHit: (interaction: SceneInteraction, payload: DraggedInventoryPayload) => void;
  onDropMiss: (payload: DraggedInventoryPayload, interaction?: SceneInteraction) => void;
  onInspect?: (interaction: SceneInteraction) => void;
  playerDropTarget?: {
    position: [number, number, number];
    onDrop: (payload: DraggedInventoryPayload) => void;
  };
};

function SceneDropTarget({
  interaction,
  draggedStack,
  onDropHit,
  onDropMiss,
  onInspect,
  markDropHandled,
}: {
  interaction: SceneInteraction;
  draggedStack: DraggedInventoryPayload | null;
  onDropHit: (interaction: SceneInteraction, payload: DraggedInventoryPayload) => void;
  onDropMiss: (payload: DraggedInventoryPayload, interaction?: SceneInteraction) => void;
  onInspect?: (interaction: SceneInteraction) => void;
  markDropHandled: () => void;
}) {
  const { Solid } = usePhysics();
  const boxes = useMemo(() => (interaction.hasCollision ? [{ halfSize: interaction.halfSize }] : []), [interaction.hasCollision, interaction.halfSize]);
  const acceptsDraggedItem =
    !draggedStack || !interaction.acceptsItemIds || interaction.acceptsItemIds.includes(draggedStack.stack.id);

  return (
    <Solid position={interaction.position} rotation={[0, interaction.rotationY ?? 0, 0]} boxes={boxes}>
      <mesh
        position={[0, 0, 0]}
        onPointerUp={(event) => {
          event.stopPropagation();

          if (!draggedStack) {
            // A click without dragging: show the inspection line / hint
            onInspect?.(interaction);
            return;
          }

          markDropHandled();
          if (!acceptsDraggedItem) {
            onDropMiss(draggedStack, interaction);
            return;
          }

          onDropHit(interaction, draggedStack);
        }}
      >
        <boxGeometry args={[interaction.halfSize[0] * 2.2, interaction.halfSize[1] * 2.2, interaction.halfSize[2] * 2.2]} />
        <meshStandardMaterial transparent opacity={0.01} depthWrite={false} colorWrite={false} />
      </mesh>
      {!interaction.invisible && (
        <group>
          <mesh position={[0, -interaction.halfSize[1] * 0.15, 0]}>
            <cylinderGeometry args={[interaction.halfSize[0] * 0.84, interaction.halfSize[0] * 0.92, interaction.halfSize[1] * 0.55, 4]} />
            <meshStandardMaterial color="#3a4f75" roughness={0.9} metalness={0.1} />
          </mesh>
          <mesh position={[0, interaction.halfSize[1] * 0.15, 0]}>
            <boxGeometry args={[interaction.halfSize[0] * 1.1, interaction.halfSize[1] * 0.42, interaction.halfSize[2] * 1.1]} />
            <meshStandardMaterial color="#7fb7ff" emissive="#3f74d2" emissiveIntensity={0.35} roughness={0.45} metalness={0.2} />
          </mesh>
        </group>
      )}
    </Solid>
  );
}

export function SceneDropTargets({
  targets,
  draggedStack,
  onDropHit,
  onDropMiss,
  onInspect,
  playerDropTarget,
}: SceneDropTargetsProps) {
  const dropHandledRef = useRef(false);

  useEffect(() => {
    dropHandledRef.current = false;

    if (!draggedStack) {
      return;
    }

    const handleWindowPointerUp = () => {
      if (dropHandledRef.current) return;
      dropHandledRef.current = true;
      onDropMiss(draggedStack);
    };

    if (typeof window === "undefined") return;
    window.addEventListener("pointerup", handleWindowPointerUp, undefined);
    return () => {
      window.removeEventListener("pointerup", handleWindowPointerUp, undefined);
    };
  }, [draggedStack, onDropMiss]);

  if (targets.length === 0 && !playerDropTarget) {
    return null;
  }

  return (
    <>
      {targets.map((interaction) => (
        <SceneDropTarget
          key={interaction.id}
          interaction={interaction}
          draggedStack={draggedStack}
          onDropHit={onDropHit}
          onDropMiss={onDropMiss}
          onInspect={onInspect}
          markDropHandled={() => {
            dropHandledRef.current = true;
          }}
        />
      ))}
      {playerDropTarget && (
        <mesh
          position={[
            playerDropTarget.position[0],
            playerDropTarget.position[1] + 1.5,
            playerDropTarget.position[2],
          ]}
          onPointerUp={(event) => {
            event.stopPropagation();
            if (!draggedStack) return;
            dropHandledRef.current = true;
            playerDropTarget.onDrop(draggedStack);
          }}
        >
          <boxGeometry args={[1.7, 4.5, 1.2]} />
          <meshBasicMaterial transparent opacity={0.01} depthWrite={false} colorWrite={false} />
        </mesh>
      )}
    </>
  );
}