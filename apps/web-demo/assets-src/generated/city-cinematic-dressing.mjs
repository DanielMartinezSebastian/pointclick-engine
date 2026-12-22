// Vestido de la ciudad para las láminas 2.5D (fase 23): qué fachada de Codex (raw/city-facades, Q-049) lleva cada
// pieza del blockout, a qué escala, y dónde va cada objeto de calle (raw/city-props, Q-050). Lo aplica
// `city-cinematic-plates.mjs` al renderizar; el blockout (`city-cinematic.mjs`, de Codex) no se toca.

/**
 * `match`: nombre del nodo (regex); `parent`: un antepasado con ese nombre (opcional). `tile`: metros que ocupa la
 * textura (ancho, alto); `offset`: metros donde empieza (u, v), para que un módulo de dos plantas empiece en su
 * forjado. `glow`: qué partes de la textura brillan solas en la máscara emisiva (`warm`: escaparates encendidos).
 */
export const FACADES = [
  { match: /^upper-floors$/, parent: "arcade-building", texture: "facade-plaster", tile: [6, 6], offset: [0, 3.6] },
  { match: /^back-wall$/, parent: "arcade-building", texture: "facade-deco", tile: [3.6, 3.6], offset: [0, 0], glow: "warm" },
  { match: /^column/, texture: "facade-arcade-stone", tile: [2, 2] },
  { match: /^front-/, texture: "facade-arcade-stone", tile: [2, 2] },
  // GLTFLoader hace únicos los nombres repetidos: el segundo "body" es "body_1".
  { match: /^body(_\d+)?$/, parent: "corner-brick", texture: "facade-painted-brick", tile: [7, 7] },
  { match: /^body(_\d+)?$/, parent: "west-brick", texture: "facade-plaster", tile: [6, 6] },
  { match: /^body(_\d+)?$/, parent: "northern-block", texture: "facade-plaster", tile: [6, 6] },
  { match: /^body(_\d+)?$/, parent: "north-warehouse", texture: "facade-warehouse", tile: [4, 4] },
  { match: /^(ground|ground-extension|sidewalk-|cross-sidewalk-)/, texture: "pavement-cobble", tile: [2.5, 2.5] },
];

/** Piezas del blockout que el vestido sustituye: las ventanas de caja donde la fachada ya trae las suyas, y el quiosco de cajas. */
export const DRESSING_HIDE = [
  { match: /^arcade-window-/, parent: "arcade-building" },
  { match: /^window-/, parent: "west-brick" },
  { match: /^window-/, parent: "northern-block" },
  { match: /^kiosk$/ },
];

/**
 * Objetos de calle como recortes verticales de cara a la cámara (en la escena 3D: profundidad y sombras correctas).
 * `foot`: (x, z) de su pie en metros; `height`: alto en metros (el ancho sale de la imagen recortada); `y0`: altura
 * del pie (un rótulo colgado). `glow: "bright"`: lo muy claro de la imagen brilla solo (los tubos del neón).
 */
export const PROPS = [
  { id: "kiosk", file: "kiosk-v1.png", foot: [-12, 5.2], height: 3.1 },
  { id: "bus-shelter", file: "bus-shelter-v1.png", foot: [0.5, 5.4], height: 2.9 },
  { id: "bench-bin", file: "bench-bin-v1.png", foot: [-9, -5.9], height: 1.1 },
  { id: "street-tree-a", file: "street-tree-v1.png", foot: [-18, -5.4], height: 6.6 },
  { id: "street-tree-b", file: "street-tree-v1.png", foot: [3, -5.4], height: 6.2 },
  { id: "street-tree-c", file: "street-tree-v1.png", foot: [9.5, -5.4], height: 6.8 },
  { id: "traffic-light", file: "traffic-light-v1.png", foot: [17.3, -4.6], height: 3.9 },
  { id: "neon-sign", file: "neon-sign-v1.png", foot: [29.7, -6.75], y0: 3.4, height: 3.8, glow: "bright" },
  // Primer término (`fg-`): entre la cámara y la acera sur, como el marco oscuro de un plano de cine.
  { id: "fg-tree-a", file: "street-tree-v1.png", foot: [-21, 10.5], height: 7.6 },
  { id: "fg-tree-b", file: "street-tree-v1.png", foot: [-3.5, 11], height: 8.2 },
  { id: "fg-bench", file: "bench-bin-v1.png", foot: [5, 9.6], height: 1.15 },
  { id: "fg-tree-c", file: "street-tree-v1.png", foot: [13, 10.5], height: 7.4 },
  { id: "fg-tree-d", file: "street-tree-v1.png", foot: [28, 10], height: 7.8 },
  // Segunda fila, solo del plano general (`fg-wide-`): ahí el suelo visible llega a unos 40 m de la acera.
  { id: "fg-wide-tree-a", file: "street-tree-v1.png", foot: [-24, 25], height: 9 },
  { id: "fg-wide-bench", file: "bench-bin-v1.png", foot: [-10, 23.5], height: 1.3 },
  { id: "fg-wide-tree-b", file: "street-tree-v1.png", foot: [4, 26], height: 9.5 },
  { id: "fg-wide-shelter", file: "bus-shelter-v1.png", foot: [16, 24], height: 3 },
];
