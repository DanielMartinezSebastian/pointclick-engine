// Proyección de la plaza v6 para smokes: píxeles nativos, cámara nativa y suelo compartido.
const unit = 19.28 / 1080;
export const townBg = (x, y) => [x * 1920 / 1672, y * 1080 / 941];
export const townPosition = (x, y) => {
  const [bx, by] = townBg(x, y), viewY = (540 - by) * unit;
  return [Math.round((bx - 960) * unit * 100) / 100, -1.35,
    Math.round((25 + (viewY - (-2.3 - 5.4) * Math.cos(-.24)) / Math.sin(-.24)) * 100) / 100];
};
export const TOWN_FOLLOW = { x: 8.4, y: 4.3, spawnZ: townPosition(850, 650)[2] };
export const townPos = (x, y) => townBg(x, y).map((v) => v * 2 / 3);
export const townPoints = {
  mug: townPos(930, 760), glitch: townPos(1100, 545), mineDoor: townPos(350, 295),
  mineDoorstep: townPos(350, 408), stairs: townPos(175, 603), townSouth: townPos(1200, 470),
};
