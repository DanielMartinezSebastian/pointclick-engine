import { createContext, useContext, type ComponentType, type ReactNode, type Ref } from "react";
import type { GameVec3 } from "@pointclick-engine/engine-core";

type Vector = { x: number; y: number; z: number };

/** Caja sólida respecto a su cuerpo. */
export type PhysicsBox = { halfSize: GameVec3; position?: GameVec3 };

/** El cuerpo que se mueve: lo que el jugador le pide, sea cual sea la física que haya detrás. */
export type PhysicsBody = {
  translation: () => Vector;
  linvel: () => Vector;
  setTranslation: (position: Vector) => void;
  setLinvel: (velocity: Vector) => void;
  /** Cambia su caja (el tamaño del personaje depende de la profundidad). */
  setBox: (box: PhysicsBox) => void;
};

export type PhysicsSolidProps = {
  position?: GameVec3;
  rotation?: GameVec3;
  /** Lo que frena el paso; sin cajas es solo un grupo. */
  boxes: readonly PhysicsBox[];
  friction?: number;
  children?: ReactNode;
};

export type PhysicsActorProps = {
  bodyRef: Ref<PhysicsBody>;
  /** Donde aparece; si cambia, se le lleva ahí. */
  position: GameVec3;
  box: PhysicsBox;
  children?: ReactNode;
};

/**
 * La física de un juego, intercambiable. El visor solo necesita esto: un mundo, sólidos quietos y un cuerpo que anda.
 * Vienen dos: `planarPhysics` (la de serie, sin dependencias) y `rapierPhysics` (entrada `/physics`, con volumen real).
 */
export type PhysicsBackend = {
  World: ComponentType<{ children: ReactNode }>;
  Solid: ComponentType<PhysicsSolidProps>;
  Actor: ComponentType<PhysicsActorProps>;
  /** Hook: llama a `step` antes de cada paso, con su duración en segundos. */
  useBeforeStep: (step: (dt: number) => void) => void;
};

export const PhysicsContext = createContext<PhysicsBackend | null>(null);

/** La física del visor en el que está. Para puertas y demás sólidos del juego: `const { Solid } = usePhysics()`. */
export function usePhysics(): PhysicsBackend {
  const backend = useContext(PhysicsContext);
  if (!backend) throw new Error("usePhysics: hace falta estar dentro de GameViewportView (o de PhysicsContext).");
  return backend;
}
