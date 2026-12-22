/**
 * Contador de órdenes de movimiento del jugador (M1): sube con cada destino de un clic y con cada inicio de tecla o
 * joystick. Una salida en la que el jugador ya está se vuelve a intentar con la siguiente orden (estaba cerrada y
 * se ha abierto desde dentro: el pósit en la puerta de la mina deja a David en el umbral).
 */
let moveCommands = 0;

export function bumpMoveCommand(): void {
  moveCommands++;
}

export function getMoveCommand(): number {
  return moveCommands;
}
