export interface SpeechPlace { /** The middle of the text. */ middle: number; width: number }
export interface SpeechPlaceOptions { /** 150 by default. */ widest?: number; /** Down to here it gets narrower instead of moving. 86 by default. */ narrowest?: number; /** Between the text and the edge. 4 by default. */ margin?: number }

/**
 * Where a text goes so that it is over whoever says it, at `over`, with `from`-`to` in sight: near an edge it gets narrower, down to a point, before it moves
 * aside. In any unit, the same for everything. Pure.
 */
export function placeSpeech(over: number, [from, to]: readonly [number, number], { widest = 150, narrowest = 86, margin = 4 }: SpeechPlaceOptions = {}): SpeechPlace {
  const room = 2 * Math.min(over - from, to - over) - 2 * margin, width = Math.min(widest, to - from - 2 * margin, Math.max(narrowest, room));
  return { middle: Math.min(Math.max(over, from + width / 2 + margin), to - width / 2 - margin), width };
}

/**
 * Where the foot of a text `height` tall goes so that all of it is between `from` and `to`, as close as it can be to `foot`, over whoever says it. If it does not fit, its
 * beginning is what is read. In any unit, the same for everything; down is more. Pure.
 */
export function keepSpeechInSight(foot: number, height: number, [from, to]: readonly [number, number], margin = 4): number {
  return Math.max(from + margin + height, Math.min(foot, to - margin));
}
