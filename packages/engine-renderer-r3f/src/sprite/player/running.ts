/** Two clicks on the floor this close, in time and in place, are a double one. */
export const DOUBLE_MS = 350, DOUBLE_REACH = 1.5;
export interface FloorClick { x: number; z: number; at: number }
/** Whether a click on the floor is the second of two: whoever gives it is in a hurry. Pure. */
export const isDoubleClick = (before: FloorClick | null, now: FloorClick): boolean => before !== null && now.at - before.at <= DOUBLE_MS && Math.hypot(now.x - before.x, now.z - before.z) <= DOUBLE_REACH;
