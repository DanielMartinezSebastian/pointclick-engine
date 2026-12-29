import { scoped } from "@pointclick-engine/engine-core/advanced";
import type { SpritePose } from "@pointclick-engine/engine-core";

/**
 * El relevo entre el dibujo de siempre de alguien y el que le pone una escena (`setPoses`). El de siempre no se esconde hasta que el otro está
 * dibujado: si no, entre medias hay un fotograma (o más, en un móvil o con la imagen por llegar) en que desaparece.
 * Y no vuelve hasta que el otro se ha quitado: con él llega lo que haya cambiado entretanto (hacia dónde mira).
 */
const onScreen = scoped(() => new Set<string>());

/** El dibujo puesto a mano de `id` ya se ve. */
export const poseShown = (id: string) => { onScreen.get().add(id); };
/** Se ha quitado: vuelve el de siempre. */
export const poseGone = (id: string) => { onScreen.get().delete(id); };
/** Si el de siempre debe esconderse ahora. `null` es esconderlo sin poner otro: no espera a nadie. */
export const posedAway = (id: string, poses: Record<string, SpritePose | null>) => poses[id] === null || onScreen.get().has(id);
