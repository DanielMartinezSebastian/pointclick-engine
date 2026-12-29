import { scoped } from "@pointclick-engine/engine-core/advanced";

/**
 * Contador de órdenes de movimiento del jugador (M1): sube con cada destino de un clic y con cada inicio de tecla o
 * joystick. Una salida en la que el jugador ya está se vuelve a intentar con la siguiente orden (estaba cerrada y
 * se ha abierto desde dentro: el pósit en la puerta de la mina deja a David en el umbral).
 */
const moveCommands = scoped(() => 0);

export function bumpMoveCommand(): void {
  moveCommands.set(moveCommands.get() + 1);
}

export function getMoveCommand(): number {
  return moveCommands.get();
}
