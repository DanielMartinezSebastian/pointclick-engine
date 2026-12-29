// Music of the first sector (bank 1): the fnStartMusic calls of its scripts, as conditions of state.
import { cond, type Condition, type SceneMusicConfig } from "@pointclick-engine/engine-core";

const track = (n: 2 | 3 | 4) => `/assets/demos/${n === 2 ? "bass-opening" : "bass-full"}/music/section-1-music-${n}.ogg`;
/** `first`: track of the room; `hobbins`: when his plays; `shot`: when the danger one plays. */
export const sectorMusic = ({ first = 2, hobbins, shot, silent }: { first?: 2 | 3; hobbins?: Condition; shot?: Condition; silent?: Condition } = {}): SceneMusicConfig => ({
  trackUrl: track(first), persistAcrossScenes: true, fadeMs: 0,
  variants: [
    ...(silent ? [{ when: silent, trackUrl: null }] : []),
    // Track 4 plays once and goes silent: the original does not repeat it either.
    ...(shot ? [{ when: shot, trackUrl: track(4), loop: false }] : []),
    ...(hobbins ? [{ when: hobbins, trackUrl: track(3) }] : []),
  ],
});
/** Walkway of the industrial level (bank 2, track 3): it plays on screens 6, 7 and 8. */
export const WALKWAY_MUSIC: SceneMusicConfig = { trackUrl: "/assets/demos/bass-full/music/section-2-music-3.ogg", persistAcrossScenes: true, fadeMs: 0 };
/** Foster goes down the watched stairs (script 4105). */
export const STAIRS_SHOT = "opening.shotMusic";
export const OPENING_MUSIC = sectorMusic({ shot: cond.flag(STAIRS_SHOT) });
