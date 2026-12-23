/**
 * Secuencia de vídeo de aventura clásica («cutscene»), en un formato normalizado y sin estado (puro): pantallas fijas,
 * fundidos, animaciones fotograma a fotograma sobre la pantalla, voces con subtítulo, sonido de fondo, música y
 * esperas. Es lo que hacen las introducciones de SCUMM y de *Beneath a Steel Sky* (`Intro::nextPart` de ScummVM):
 * un importador las traduce a esto y el renderer las reproduce (`CutscenePlayer`). Al revés que `CinematicSequence`
 * (un actor que recorre una ruta en la escena), aquí todo son imágenes y audio en orden.
 */

/**
 * Animación sobre la pantalla, con sus fotogramas en una hoja (`sheet`). Dos formas:
 *  - fotogramas completos: `columns` por fila, cada uno de `frameSize` píxeles;
 *  - parches (`patches`, como las secuencias delta de los juegos clásicos): cada fotograma pinta solo lo que cambia,
 *    `[sx, sy, ancho, alto, dx, dy]` de la hoja a la pantalla (ancho 0: no cambia nada). Mucho más ligera cuando solo se
 *    mueve una parte (un fuego, una boca).
 */
export interface CutsceneAnimation {
  sheet: string;
  frames: number;
  /** Duración de cada fotograma (BASS: 60 ms). */
  frameMs: number;
  columns?: number;
  frameSize?: [number, number];
  patches?: Array<[number, number, number, number, number, number]>;
}

export type CutsceneStep =
  /** Pone una imagen como pantalla (sin fundido: va a oscuras si la secuencia está fundida). */
  | { show: string }
  /** Fundido desde negro / a negro, en ms (BASS: 32 pasos de 20 ms). */
  | { fadeIn: number }
  | { fadeOut: number }
  /** Arranca una animación sobre la pantalla; con `wait`, la secuencia sigue cuando acaba. Su último fotograma queda. */
  | { animate: string; wait?: boolean }
  | { waitAnimation: true }
  | { stopAnimation: true }
  /** Voz (con su subtítulo, opcional, y quién habla). No espera: `waitVoice` sí. */
  | { voice: string; text?: string; speaker?: string }
  | { waitVoice: true }
  /** Sonido de fondo (uno a la vez), en bucle o una vez. */
  | { sound: string; loop?: boolean }
  | { stopSound: true }
  | { music: string }
  | { delay: number }
  /** Borra una franja de la pantalla (BASS: las 8 filas de debajo de la sala). */
  | { clear: [number, number, number, number] };

export interface CutsceneSequence {
  id: string;
  /** Tamaño de la pantalla en píxeles nativos (BASS: 320x200). */
  size: [number, number];
  animations: Record<string, CutsceneAnimation>;
  steps: CutsceneStep[];
}

export type CutsceneStepKind = "show" | "fadeIn" | "fadeOut" | "animate" | "waitAnimation" | "stopAnimation"
  | "voice" | "waitVoice" | "sound" | "stopSound" | "music" | "delay" | "clear";

const KINDS: readonly CutsceneStepKind[] = ["show", "fadeIn", "fadeOut", "animate", "waitAnimation", "stopAnimation",
  "voice", "waitVoice", "sound", "stopSound", "music", "delay", "clear"];

/** Qué hace un paso (su clave distintiva). */
export function cutsceneStepKind(step: CutsceneStep): CutsceneStepKind {
  const kind = KINDS.find((k) => k in step);
  if (!kind) throw new Error(`Paso de cutscene desconocido: ${JSON.stringify(step)}`);
  return kind;
}

/** Problemas de una secuencia (vacío si está bien): pasos desconocidos y animaciones sin definir. */
export function validateCutscene(sequence: CutsceneSequence): string[] {
  const problems: string[] = [];
  sequence.steps.forEach((step, i) => {
    const kind = KINDS.find((k) => k in step);
    if (!kind) problems.push(`paso ${i}: desconocido`);
    else if (kind === "animate" && !sequence.animations[(step as { animate: string }).animate]) {
      problems.push(`paso ${i}: animación «${(step as { animate: string }).animate}» sin definir`);
    }
  });
  for (const [id, anim] of Object.entries(sequence.animations)) {
    if (!(anim.frames > 0 && anim.frameMs > 0)) problems.push(`animación ${id}: frames y frameMs > 0`);
    else if (anim.patches ? anim.patches.length !== anim.frames : !(anim.columns && anim.columns > 0 && anim.frameSize)) {
      problems.push(`animación ${id}: un parche por fotograma, o columns y frameSize`);
    }
  }
  return problems;
}

/** Todos los ficheros que usa la secuencia (para precargarlos). */
export function cutsceneAssets(sequence: CutsceneSequence): { images: string[]; audio: string[] } {
  const images = new Set<string>(Object.values(sequence.animations).map((a) => a.sheet));
  const audio = new Set<string>();
  for (const step of sequence.steps) {
    if ("show" in step) images.add(step.show);
    if ("voice" in step) audio.add(step.voice);
    if ("sound" in step) audio.add(step.sound);
    if ("music" in step) audio.add(step.music);
  }
  return { images: [...images], audio: [...audio] };
}

/**
 * Qué pintar para el fotograma `frame`: `[sx, sy, ancho, alto, dx, dy]` de la hoja a la pantalla (ancho 0: nada).
 * Con fotogramas completos, la celda entera en (0, 0).
 */
export function cutsceneFrameRect(anim: CutsceneAnimation, frame: number): [number, number, number, number, number, number] {
  const f = Math.max(0, Math.min(anim.frames - 1, frame));
  if (anim.patches) return anim.patches[f] ?? [0, 0, 0, 0, 0, 0];
  const [w, h] = anim.frameSize ?? [0, 0];
  const columns = anim.columns ?? 1;
  return [(f % columns) * w, Math.floor(f / columns) * h, w, h, 0, 0];
}
