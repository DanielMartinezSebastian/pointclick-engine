// Música del primer sector (banco 1): las llamadas fnStartMusic de sus guiones, como condiciones de estado.
import { cond, type Condition, type SceneMusicConfig } from "@pointclick-engine/engine-core";

const track = (n: 2 | 3 | 4) => `/assets/demos/${n === 2 ? "bass-opening" : "bass-full"}/music/section-1-music-${n}.ogg`;
/** `first`: pista de la sala; `hobbins`: cuándo suena la suya; `shot`: cuándo suena la de peligro. */
export const sectorMusic = ({ first = 2, hobbins, shot }: { first?: 2 | 3; hobbins?: Condition; shot?: Condition } = {}): SceneMusicConfig => ({
  trackUrl: track(first), persistAcrossScenes: true, fadeMs: 0,
  variants: [
    // La pista 4 suena una vez y queda en silencio: el original tampoco la repite.
    ...(shot ? [{ when: shot, trackUrl: track(4), loop: false }] : []),
    ...(hobbins ? [{ when: hobbins, trackUrl: track(3) }] : []),
  ],
});
/** Foster baja por la escalera vigilada (guion 4105). */
export const STAIRS_SHOT = "opening.shotMusic";
export const OPENING_MUSIC = sectorMusic({ shot: cond.flag(STAIRS_SHOT) });
