/**
 * Agnostic character definition: pure data + pure helpers (no React/Three).
 * A consumer describes its own character with `CharacterDefinition` and passes
 * it to the runtime. David's definition below is the embedded default kept for
 * backwards compatibility.
 */

import type { ComponentType } from "react";

export type CharacterDirection = "idle" | "north" | "south" | "west" | "east";

/** Stylized back-scattering on the alpha silhouette, independent of painted color. */
export interface SpriteRimLight {
  strength: number;
  /** Width in pixels at a reference sprite height of 256px. Default 1.5. */
  width?: number;
}

export interface CharacterClip {
  /** Frame image URLs, in playback order. */
  frames: string[];
  /** Tangent-space normal maps, one per color frame (same canvas and pivot). */
  normalFrames?: string[];
  /** Normal-map XY strength, in [0, 2]. Defaults to 1. */
  normalStrength?: number;
  rimLight?: SpriteRimLight;
  fps: number;
  /** Defaults to true. */
  loop?: boolean;
  /** Mirror the sprite horizontally while this clip plays. */
  mirror?: boolean;
}

/** Lo que recibe un personaje en 3D en cada momento. */
export interface CharacterModelProps {
  /** `idle` parado; si no, hacia dónde anda. */
  moving: boolean;
  /** Hacia dónde mira: la última dirección en la que anduvo. */
  facing: Exclude<CharacterDirection, "idle">;
  speaking: boolean;
  /** Acción en curso (`act.animate`), si es una de `actions`. */
  action: string | null;
  /** Escala por la profundidad (`size`). */
  scale: number;
}

export interface CharacterDefinition {
  id: string;
  /**
   * Personaje con volumen: un componente (un GLTF, unas mallas) con el origen entre los pies y mirando hacia +z, que
   * sustituye al sprite. Se crea con `modelCharacter`. Las luces y sombras propias de los sprites no se le aplican.
   */
  model?: ComponentType<CharacterModelProps>;
  clips: Record<CharacterDirection, CharacterClip>;
  /** Clip played while the character speaks and stands idle. */
  speaking?: CharacterClip;
  /**
   * Rest clip per last walking direction (classic adventures stop facing where they went).
   * Missing directions fall back to `clips.idle`.
   */
  stand?: Partial<Record<Exclude<CharacterDirection, "idle">, CharacterClip>>;
  /**
   * Clips de un solo pase por nombre (coger algo, empujar, encogerse de hombros) que lanza `act.animate` con
   * el id del personaje ("player" o el del NPC). Mientras suena, sustituye al de andar o al de reposo.
   */
  actions?: Record<string, CharacterClip>;
  /** Hablar según hacia dónde mira (el jugador, por su última dirección). Las que falten usan `speaking`. */
  speakingByDirection?: Partial<Record<Exclude<CharacterDirection, "idle">, CharacterClip>>;
  /** NPC en reposo: reproduce su clip `idle` entero en bucle (reposo animado) en vez de su primer fotograma. */
  idleLoop?: boolean;
  /** Gestos de reposo de un pase; el peso cero excluye una variante. Se interrumpen al hablar o actuar. */
  idleVariants?: { clip: CharacterClip; weight: number }[];
  /** Pausa aleatoria en milisegundos entre gestos; por defecto [2000, 6000]. */
  idlePause?: [number, number];
  /**
   * `[minScale, maxScale]`: sprite scale at the nearest/farthest depth
   * (the plane is 2 world units tall before scaling). Default `[1.4, 2.94]`.
   */
  size?: [number, number];
}

/** Shape consumed by the sprite component (kept for the legacy exports). */
export interface ResolvedSpriteAnimation {
  frames: readonly string[];
  normalFrames?: readonly string[];
  normalStrength?: number;
  rimLight?: SpriteRimLight;
  fps: number;
  loop?: boolean;
  flipX?: boolean;
}

export const DEFAULT_CHARACTER_SIZE: [number, number] = [1.4, 2.94];

/** `<root>/<prefix>_0001.png`, `_0002.png`, ... (4-digit zero padded). */
export function buildFrameUrls(
  root: string,
  prefix: string,
  count: number,
  startIndex = 1,
): string[] {
  return Array.from(
    { length: count },
    (_, index) => `${root}/${prefix}_${String(startIndex + index).padStart(4, "0")}.png`,
  );
}

export function toSpriteAnimation(clip: CharacterClip): ResolvedSpriteAnimation {
  validateSpriteSurface(clip);
  const animation: ResolvedSpriteAnimation = { frames: clip.frames, fps: clip.fps };
  if (clip.normalFrames) animation.normalFrames = clip.normalFrames;
  if (clip.normalStrength !== undefined) animation.normalStrength = clip.normalStrength;
  if (clip.rimLight) animation.rimLight = clip.rimLight;
  if (clip.loop !== undefined) animation.loop = clip.loop;
  if (clip.mirror) animation.flipX = true;
  return animation;
}

/** Fail before loading a sequence whose surface maps cannot follow its color frames. */
export function validateSpriteSurface(animation: Pick<ResolvedSpriteAnimation, "frames" | "normalFrames" | "normalStrength" | "rimLight">): void {
  if (animation.normalFrames && (animation.normalFrames.length !== animation.frames.length || animation.normalFrames.some((url) => !url))) {
    throw new Error("normalFrames must contain one non-empty URL per color frame");
  }
  if (animation.normalStrength !== undefined && (!Number.isFinite(animation.normalStrength) || animation.normalStrength < 0 || animation.normalStrength > 2)) {
    throw new Error("normalStrength must be a finite number in [0, 2]");
  }
  if (animation.rimLight && (!Number.isFinite(animation.rimLight.strength) || animation.rimLight.strength < 0 || animation.rimLight.strength > 2
    || !Number.isFinite(animation.rimLight.width ?? 1.5) || (animation.rimLight.width ?? 1.5) <= 0 || (animation.rimLight.width ?? 1.5) > 8)) {
    throw new Error("rimLight requires strength in [0, 2] and width in (0, 8]");
  }
}

/** Clip for a direction/action. */
export function selectClip(
  character: CharacterDefinition,
  direction: CharacterDirection,
): CharacterClip {
  return character.clips[direction];
}

/** Resolved animations per direction. */
export function resolveCharacterSprites(
  character: CharacterDefinition,
): Record<CharacterDirection, ResolvedSpriteAnimation> {
  return {
    idle: toSpriteAnimation(character.clips.idle),
    north: toSpriteAnimation(character.clips.north),
    south: toSpriteAnimation(character.clips.south),
    west: toSpriteAnimation(character.clips.west),
    east: toSpriteAnimation(character.clips.east),
  };
}

/** Every animation to preload: the 5 direction clips, then speaking (if any). */
export function listCharacterAnimations(
  character: CharacterDefinition,
): ResolvedSpriteAnimation[] {
  const sprites = resolveCharacterSprites(character);
  const all: ResolvedSpriteAnimation[] = [...Object.values(sprites)];
  if (character.speaking) all.push(toSpriteAnimation(character.speaking));
  all.push(...Object.values(resolveStandSprites(character)));
  for (const clip of Object.values(character.actions ?? {})) all.push(toSpriteAnimation(clip));
  for (const clip of Object.values(character.speakingByDirection ?? {})) if (clip) all.push(toSpriteAnimation(clip));
  for (const variant of character.idleVariants ?? []) all.push(toSpriteAnimation(variant.clip));
  return all;
}

/** Resolved rest clips per direction (only the ones the character defines). */
export function resolveStandSprites(
  character: CharacterDefinition,
): Partial<Record<Exclude<CharacterDirection, "idle">, ResolvedSpriteAnimation>> {
  const out: Partial<Record<Exclude<CharacterDirection, "idle">, ResolvedSpriteAnimation>> = {};
  for (const [direction, clip] of Object.entries(character.stand ?? {})) {
    if (clip) out[direction as Exclude<CharacterDirection, "idle">] = toSpriteAnimation(clip);
  }
  return out;
}

/** Base frames for the varied speaking animation. Falls back to idle frames. */
export function speakingBaseFrames(character: CharacterDefinition): readonly string[] {
  return character.speaking?.frames ?? character.clips.idle.frames;
}

const DAVE_SPRITE_ROOT = "/assets/sprites/david";

/** @deprecated Embedded default. Define your own `CharacterDefinition`. */
export const DAVE_CHARACTER_DEFINITION: CharacterDefinition = {
  id: "david",
  clips: {
    idle: { frames: [`${DAVE_SPRITE_ROOT}/david_idle.png`], fps: 1, loop: true },
    north: {
      frames: buildFrameUrls(DAVE_SPRITE_ROOT, "david-walk-north", 9).reverse(),
      fps: 16,
      loop: true,
    },
    south: {
      frames: buildFrameUrls(DAVE_SPRITE_ROOT, "david-walk-south", 8, 3),
      fps: 16,
      loop: true,
    },
    west: {
      frames: buildFrameUrls(DAVE_SPRITE_ROOT, "david-walk-west", 9).reverse(),
      fps: 16,
      loop: true,
      mirror: true,
    },
    east: {
      frames: buildFrameUrls(DAVE_SPRITE_ROOT, "david-walk-west", 9).reverse(),
      fps: 16,
      loop: true,
    },
  },
  speaking: {
    frames: buildFrameUrls(DAVE_SPRITE_ROOT, "david_speaking", 8),
    fps: 8,
    loop: true,
  },
  size: [1.4, 2.94],
};
