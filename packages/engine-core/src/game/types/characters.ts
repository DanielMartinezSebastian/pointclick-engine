/** An action that a character can be asked for (`act.animate`): which clip of its GLB it is, and how long it lasts, for the script to wait without opening it. */
export interface CharacterGesture { clip: string; seconds: number }

/**
 * Somebody with volume, written in the content: a GLB with its skeleton and its clips. An NPC wears it by its `id` (`characterId`), and it goes before one of the viewport (`characters`)
 * with the same name.
 */
export interface GameCharacter {
  id: string;
  /** Address of a GLB. */
  src: string;
  /** How tall, next to anybody else in the same place. 1 by default. */
  scale?: number;
  /** Degrees that it is turned for its face to look ahead (+z). 0 by default. */
  turn?: number;
  /** The clips of the GLB for each moment. Without `idle`, it stays as it begins to walk; without `talk`, it talks as it rests; without `run` (see `ground.runSpeed`), it runs as it walks. */
  clips?: { idle?: string; walk?: string; run?: string; talk?: string };
  /** How many times its own height it walks in a second, with its clip as it came: that is how the feet do not slide. Without it, the clip goes at its own pace. */
  pace?: number;
  /** The same, for `clips.run`. */
  runPace?: number;
  /** By the name that the scripts give them. */
  actions?: Record<string, CharacterGesture>;
  /** It is the one who is played, if the game has no `players`. */
  lead?: boolean;
}
