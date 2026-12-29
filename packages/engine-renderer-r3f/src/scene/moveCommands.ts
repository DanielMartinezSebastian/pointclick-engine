import { scoped } from "@pointclick-engine/engine-core/advanced";

/**
 * Counter of the player's movement orders: it goes up with each destination of a click and each time a key or the joystick starts. An exit the player
 * is already in is tried again with the next order (it was closed, and has been opened from inside).
 */
const moveCommands = scoped(() => 0);

export function bumpMoveCommand(): void {
  moveCommands.set(moveCommands.get() + 1);
}

export function getMoveCommand(): number {
  return moveCommands.get();
}
