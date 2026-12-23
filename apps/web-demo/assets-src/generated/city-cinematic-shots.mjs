// Planos de la cinemática urbana en 2.5D (fase 23). Cada plano es una lámina del blockout vista con la cámara fija
// del motor (ortográfica, inclinada `tilt`): el mundo de la ciudad (metros, Y arriba) se lleva al de la escena con
// `escena = anchor + scale · Ry(yaw) · (p − lookAt)`, y `lookAt` cae en el centro del encuadre. Así la luz del motor
// cae sobre la geometría real del render. Lo usan el renderizador de láminas y el generador del glTF (sus cámaras).

/** La cámara del motor: igual que `DEFAULT_SCENE_CAMERA` (lo comprueba `city-cinematic.test.ts`). */
export const ENGINE_CAMERA = { position: [0, 5.4, 25], tilt: -0.24, viewHeight: 19.28, frame: [1920, 1080] };
/** Altura del suelo de las escenas (y del motor a la que va y = 0 de la ciudad). */
export const FLOOR_Y = -2.5;

/**
 * `height`: metros de la ciudad visibles en vertical. `hide`: nodos que no salen en la lámina (los que quedan entre
 * la cámara y lo que se enseña: un corte, como quitar una pared en un plató). `occluders`: grupos de nodos que se
 * renderizan aparte como planos con sombra (columnas, farolas, quiosco), con su línea de suelo en la ciudad (`base`, x y z). `far`: nodos que van en
 * una capa lejana aparte (grupo `far`, con niebla). `sky`: el telón del cielo (Q-051) en `z` de la ciudad, con la
 * línea de tejados `lift` metros sobre el suelo (va tapada por delante; debajo se alarga su fila de abajo). Con la
 * cámara a 14° solo se ve cielo en el plano general: en los otros el borde de arriba cae en las fachadas.
 */
// Como mucho cuatro planos con sombra por escena (MAX_SHADOW_OCCLUDERS): por eso farolas, árboles, banco y semáforo
// van juntos en la acera norte, y quiosco y marquesina en la sur (city-cinematic-dressing.mjs).
const STREET_OCCLUDERS = [
  { id: "columns", match: /^column/, base: [0, -6.9] },
  { id: "street-north", match: /^(lamp-|prop-(street-tree|bench-bin|traffic-light))/, base: [0, -5.2] },
  { id: "street-south", match: /^prop-(kiosk|bus-shelter)/, base: [0, 5.3] },
  { id: "front-columns", match: /^front-/, base: [0, 6.3] },
];
/** Capas sin sombra (no cuentan para el tope de cuatro): el primer término, delante de todo. */
const FOREGROUND = [{ id: "foreground", match: /^prop-fg-/, base: [0, 9.6] }];
export const SHOTS = [
  {
    // Encuadrado alto (lookAt al norte de la calle): el tercio de arriba es el cielo sobre los tejados del pórtico.
    id: "city-wide", lookAt: [-6, 0, -22], yaw: 0, height: 27, sky: { z: -26, lift: 6.5 },
    hide: ["south-concrete", "south-corner"],
    occluders: STREET_OCCLUDERS, far: [], layers: FOREGROUND,
  },
  {
    id: "city-columns", lookAt: [-9, 0, -6.5], yaw: 0, height: 12.5,
    hide: ["south-concrete", "south-corner", "prop-fg-wide-tree-a", "prop-fg-wide-bench", "prop-fg-wide-tree-b", "prop-fg-wide-shelter"],
    occluders: STREET_OCCLUDERS, far: [], layers: FOREGROUND,
  },
  {
    // La esquina desde el sur: el coche llega de perfil, gira a la izquierda y se aleja por la transversal; los faros
    // barren la fachada sur del edificio de ladrillo y acaban en el almacén del fondo (capa lejana, con niebla).
    id: "city-corner", lookAt: [19, 0, -11], yaw: 0, height: 15,
    hide: ["south-concrete", "south-corner", "prop-fg-wide-tree-a", "prop-fg-wide-bench", "prop-fg-wide-tree-b", "prop-fg-wide-shelter"],
    occluders: [STREET_OCCLUDERS[1], STREET_OCCLUDERS[3]],
    far: [{ id: "far", match: /^(north-warehouse|warehouse-door|northern-block)$/ }],
    layers: FOREGROUND,
  },
];

const { position: [cx, cy, cz], tilt, viewHeight, frame: [fw, fh] } = ENGINE_CAMERA;
const cos = Math.cos(tilt), sin = Math.sin(tilt), unit = viewHeight / fh;

/** El punto del suelo (y = FLOOR_Y) al que apunta el centro de la cámara del motor. */
export const ANCHOR = (() => {
  // Rayo central: (0, sin, -cos) desde la cámara (la cámara mira a -Z inclinada `tilt`).
  const t = (FLOOR_Y - cy) / sin;
  return [cx, FLOOR_Y, cz - t * cos];
})();

/** El espacio de escena del plano (`CinematicShotSpace` del core). */
export function shotSpace(shot) {
  return { scale: viewHeight / shot.height, yaw: shot.yaw, origin: shot.lookAt, anchor: ANCHOR };
}

/** Un punto de la ciudad en la escena del plano. Ry como Three: x' = x cos + z sin, z' = −x sin + z cos. */
export function toScene(shot, [x, y, z]) {
  const { scale, yaw, origin: [ox, oy, oz] } = shotSpace(shot);
  const dx = x - ox, dz = z - oz, c = Math.cos(yaw), s = Math.sin(yaw);
  return [ANCHOR[0] + scale * (dx * c + dz * s), ANCHOR[1] + scale * (y - oy), ANCHOR[2] + scale * (-dx * s + dz * c)];
}

/** Píxel (encuadre de 1920×1080) de un punto de la escena: `sceneProjection().worldToPixel` del core. */
export function sceneToPixel([x, y, z]) {
  return [fw / 2 + (x - cx) / unit, fh / 2 - ((y - cy) * cos + (z - cz) * sin) / unit];
}

/** z de la escena del suelo que se ve en la fila `row`: `sceneProjection().floorZ` del core. */
export function floorZ(row) {
  return cz + ((fh / 2 - row) * unit - (FLOOR_Y - cy) * cos) / sin;
}

/** La cámara del plano en la ciudad, para el glTF: posición, cuaternión [x, y, z, w] y semiextensiones. */
export function shotCamera(shot) {
  const { scale, yaw, origin: [ox, oy, oz] } = shotSpace(shot);
  const [ex, ey, ez] = [cx - ANCHOR[0], cy - ANCHOR[1], cz - ANCHOR[2]].map((v) => v / scale);
  const c = Math.cos(-yaw), s = Math.sin(-yaw);
  const position = [ox + ex * c + ez * s, oy + ey, oz - ex * s + ez * c];
  // Ry(−yaw) · Rx(tilt).
  const [hy, hx] = [-yaw / 2, tilt / 2];
  const qy = [0, Math.sin(hy), 0, Math.cos(hy)], qx = [Math.sin(hx), 0, 0, Math.cos(hx)];
  const q = [
    qy[3] * qx[0] + qy[0] * qx[3] + qy[1] * qx[2] - qy[2] * qx[1],
    qy[3] * qx[1] - qy[0] * qx[2] + qy[1] * qx[3] + qy[2] * qx[0],
    qy[3] * qx[2] + qy[0] * qx[1] - qy[1] * qx[0] + qy[2] * qx[3],
    qy[3] * qx[3] - qy[0] * qx[0] - qy[1] * qx[1] - qy[2] * qx[2],
  ];
  return { position, rotation: q, ymag: shot.height / 2, xmag: (shot.height * fw) / fh / 2 };
}
