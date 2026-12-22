/** Negative priorities keep R3F's automatic render; every consumer sees one pose. */
export const FRAME_PHASE = {
  physics: -10,
  movement: -5,
  animation: -4,
  heldItem: -3,
  playerLight: -2,
  backgroundLight: -1,
  spriteLight: -0.5,
} as const;
