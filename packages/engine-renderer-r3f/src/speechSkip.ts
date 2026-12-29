import { bindGame, scoped } from "@pointclick-engine/engine-core/advanced";

/**
 * Salto del bocadillo con un click o un toque en cualquier parte del juego.
 *
 * Solo hay un bocadillo a la vez (del jugador o de un NPC): el que esta abierto registra
 * aqui su salto y el viewport lo llama al recibir una pulsacion sobre el lienzo.
 */
type SkipHandler = () => void | boolean;

const activeSkip = scoped<SkipHandler | null>(() => null);

/**
 * Registra el salto del bocadillo abierto. Si devuelve `false`, el gesto sigue hasta la escena: una charla de fondo,
 * que no quita el control, no debe gastar los clics. Devuelve la funcion que lo retira. */
export function registerSpeechSkip(handler: SkipHandler): () => void {
  activeSkip.set(handler);
  return bindGame(() => {
    if (activeSkip.get() === handler) activeSkip.set(null);
  });
}

/** Hay un bocadillo abierto que se puede saltar. */
export function hasSpeechSkip(): boolean {
  return activeSkip.get() !== null;
}

/**
 * Salta el bocadillo abierto: si la linea se esta escribiendo, la completa; si ya esta
 * completa, la cierra (salvo que espere una eleccion). Devuelve `true` si se ha gastado el gesto.
 */
export function skipSpeech(): boolean {
  const skip = activeSkip.get();
  return skip !== null && skip() !== false;
}
