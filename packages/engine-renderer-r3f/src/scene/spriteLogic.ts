/**
 * Peticiones de animación pendientes de sprites de escena que no se dibujan (ocultos por `when` o de otra sala):
 * nadie las reproducirá, así que hay que darlas por terminadas para no dejar esperando a quien las pidió.
 * `known` son los ids de sprites de escena vistos; el resto de objetivos (jugador, NPC) no se toca.
 */
export function orphanedSpriteRequests(
  requests: Readonly<Record<string, { seq: number; done: boolean }>>,
  known: ReadonlySet<string>,
  shown: ReadonlySet<string>,
): [string, number][] {
  return Object.entries(requests).flatMap(([id, request]) => !request.done && known.has(id) && !shown.has(id) ? [[id, request.seq] as [string, number]] : []);
}
