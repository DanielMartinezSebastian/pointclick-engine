import { scoped } from "@pointclick-engine/engine-core/advanced";
import type { SpritePose } from "@pointclick-engine/engine-core";

/**
 * The handover between someone's usual drawing and the one a scene gives them (`setPoses`). The usual one is not hidden until the other is drawn:
 * otherwise there is a frame in between (or more, on a phone or with the image on its way) in which they disappear. And it does not come back until
 * the other has been removed: with it comes whatever changed in the meantime (which way they look).
 */
const onScreen = scoped(() => new Set<string>());

/** The drawing of `id` placed by hand can now be seen. */
export const poseShown = (id: string) => { onScreen.get().add(id); };
/** It has been removed: the usual one is back. */
export const poseGone = (id: string) => { onScreen.get().delete(id); };
/** Whether the usual one should hide now. `null` hides it without putting another: it waits for nobody. */
export const posedAway = (id: string, poses: Record<string, SpritePose | null>) => poses[id] === null || onScreen.get().has(id);
