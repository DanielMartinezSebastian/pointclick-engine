/**
 * Salto del bocadillo con un click o un toque en cualquier parte del juego.
 *
 * Solo hay un bocadillo a la vez (del jugador o de un NPC): el que esta abierto registra
 * aqui su salto y el viewport lo llama al recibir una pulsacion sobre el lienzo.
 */
type SkipHandler = () => void | boolean;

let activeSkip: SkipHandler | null = null;

/**
 * Registra el salto del bocadillo abierto. Si devuelve `false`, el gesto sigue hasta la escena: una charla de fondo,
 * que no quita el control, no debe gastar los clics. Devuelve la funcion que lo retira. */
export function registerSpeechSkip(handler: SkipHandler): () => void {
  activeSkip = handler;
  return () => {
    if (activeSkip === handler) activeSkip = null;
  };
}

/** Hay un bocadillo abierto que se puede saltar. */
export function hasSpeechSkip(): boolean {
  return activeSkip !== null;
}

/**
 * Salta el bocadillo abierto: si la linea se esta escribiendo, la completa; si ya esta
 * completa, la cierra (salvo que espere una eleccion). Devuelve `true` si se ha gastado el gesto.
 */
export function skipSpeech(): boolean {
  if (!activeSkip) return false;
  return activeSkip() !== false;
}
