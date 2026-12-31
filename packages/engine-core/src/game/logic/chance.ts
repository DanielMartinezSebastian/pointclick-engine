/** The chance of whatever is given none of its own: `Math.random`, until somebody asks for one that can be repeated. */
let source: (() => number) | null = null;

/** A number in [0, 1). */
export const chance = (): number => (source ?? Math.random)();
/** From now on, all the chance of the engine comes from `random` (`seededRandom`); `null`, from `Math.random` again. */
export function setChance(random: (() => number) | null): void { source = random; }
