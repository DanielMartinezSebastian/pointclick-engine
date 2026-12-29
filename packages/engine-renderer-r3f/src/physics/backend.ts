import { createContext, useContext, type ComponentType, type ReactNode, type Ref } from "react";
import type { GameVec3 } from "@pointclick-engine/engine-core";

type Vector = { x: number; y: number; z: number };

/** A solid box relative to its body. */
export type PhysicsBox = { halfSize: GameVec3; position?: GameVec3 };

/** The body that moves: what the player asks of it, whatever physics is behind. */
export type PhysicsBody = {
  translation: () => Vector;
  linvel: () => Vector;
  setTranslation: (position: Vector) => void;
  setLinvel: (velocity: Vector) => void;
  /** Changes its box (the size of the character depends on the depth). */
  setBox: (box: PhysicsBox) => void;
};

export type PhysicsSolidProps = {
  position?: GameVec3;
  rotation?: GameVec3;
  /** What stops the step; without boxes it is just a group. */
  boxes: readonly PhysicsBox[];
  friction?: number;
  children?: ReactNode;
};

export type PhysicsActorProps = {
  bodyRef: Ref<PhysicsBody>;
  /** Where it appears; if it changes, it is taken there. */
  position: GameVec3;
  box: PhysicsBox;
  children?: ReactNode;
};

/**
 * The physics of a game, interchangeable. The viewport only needs this: a world, still solids and a body that walks. There are two: `planarPhysics`
 * (the default, without dependencies) and `rapierPhysics` (the entry `/physics`, with real volume).
 */
export type PhysicsBackend = {
  World: ComponentType<{ children: ReactNode }>;
  Solid: ComponentType<PhysicsSolidProps>;
  Actor: ComponentType<PhysicsActorProps>;
  /** Hook: calls `step` before each step, with its length in seconds. */
  useBeforeStep: (step: (dt: number) => void) => void;
};

export const PhysicsContext = createContext<PhysicsBackend | null>(null);

/** The physics of the viewport it is in. For doors and other solids of the game: `const { Solid } = usePhysics()`. */
export function usePhysics(): PhysicsBackend {
  const backend = useContext(PhysicsContext);
  if (!backend) throw new Error("usePhysics: it has to be inside GameViewportView (or PhysicsContext).");
  return backend;
}
