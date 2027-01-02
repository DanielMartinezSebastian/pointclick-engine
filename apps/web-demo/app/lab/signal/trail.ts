// Where she has been, and what is still out of order because of it. No screen: it is given her place and the time that goes by.

/** How many marks there can be at once: as many as the shader looks at. */
export const MARKS = 64;
/** World units from one mark to the next. */
export const SPACING = 0.42;
/** Further than this in one go is not a step: another place, a saved game. */
const JUMP = 3;
/** Seconds that are let go by at most: a tab that comes back does not catch up. */
const LONGEST = 0.1;

export interface Mark { x: number; z: number; age: number; /** In [0, 1): each one is different, and stays as it is. */ seed: number }
export interface Trail { marks: Mark[]; at: [number, number] | null; /** Since the last mark. */ gone: number; count: number }
export const createTrail = (): Trail => ({ marks: [], at: null, gone: 0, count: 0 });

/** Marks by distance, not by frames: the same walk leaves the same ones at 30 and at 120 a second. */
export function walkTrail(trail: Trail, x: number, z: number, delta: number, life: number): void {
  const step = Math.min(Math.max(0, delta), LONGEST); for (const mark of trail.marks) mark.age += step;
  trail.marks = life > 0 ? trail.marks.filter(({ age }) => age < life) : [];
  const from = trail.at; trail.at = [x, z]; if (!from || life <= 0) { trail.gone = 0; return; }
  const way = Math.hypot(x - from[0], z - from[1]); if (way > JUMP) { trail.marks = []; trail.gone = 0; return; }
  for (let next = SPACING - trail.gone; next <= way; next += SPACING) { const part = next / way; trail.count += 1; trail.marks.push({ x: from[0] + (x - from[0]) * part, z: from[1] + (z - from[1]) * part, age: 0, seed: (trail.count * 0.61803) % 1 }); }
  trail.gone = (trail.gone + way) % SPACING; if (trail.marks.length > MARKS) trail.marks.splice(0, trail.marks.length - MARKS);
}
/** What is left of a mark: whole for a good while, and then it goes. */
export const strengthOf = ({ age }: Mark, life: number): number => { const left = Math.min(1, Math.max(0, 1 - age / life)); return Math.min(1, left * 1.6); };

/** Seconds for a thing to give in, and to come back to itself. */
const GIVES = 0.7, HEALS = 3;
export const chargeOf = (now: number, distance: number, radius: number, delta: number): number => {
  const step = Math.min(Math.max(0, delta), LONGEST), wanted = Math.min(1, Math.max(0, (1 - distance / radius) * 2));
  return wanted > now ? Math.min(wanted, now + step / GIVES) : Math.max(wanted, now - step / HEALS);
};
