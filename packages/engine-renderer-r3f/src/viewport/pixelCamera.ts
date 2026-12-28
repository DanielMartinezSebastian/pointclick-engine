import { clampPixelWindow, pixelWindowLayout, pixelWindowOffset, pixelWindowZoom } from "./pixelWindow";

export interface PixelCameraOptions {
  /** Columnas y filas del juego: la cámara trabaja en sus píxeles. */
  grid: [number, number];
  /** Lo más que acerca el pellizco, respecto a cubrir el hueco. Por defecto, 3. */
  maxZoom?: number;
  /** Lo que se queda quieta tras moverla con el dedo, antes de volver a seguir (ms). Por defecto, 3000. */
  holdMs?: number;
  /** Suavizado del seguimiento (s) y zona muerta (fracción de lo visible). Por defecto, 0,25 y 0,12. */
  smoothing?: number;
  deadZone?: number;
}

export interface PixelCameraTarget {
  /** A quién seguir, en píxeles del juego. */
  target: [number, number];
  /** Va a su sitio sin transición: otra sala, o el principio. */
  jump?: boolean;
  /** No espera a que acabe la pausa tras el arrastre. */
  urgent?: boolean;
  /**
   * Dónde está quien habla ahora: la cámara va con él. Entre una frase suya y la siguiente no vuelve a `target`, mientras dure
   * `conversation`: volvería solo para irse otra vez.
   */
  speaker?: [number, number] | null;
  /** La conversación o la escena sigue. `"waiting"`: espera a que quien juega elija, y ahí se queda lo que haga falta. */
  conversation?: boolean | "waiting";
}

/** Lo que hay que pintar, todo del mismo instante: tamaño y posición nunca van por separado. */
export interface PixelCameraView {
  /** Escala del fotograma, y tamaño en pantalla de la ventana que lo recorta (px CSS). */
  scale: number;
  width: number;
  height: number;
  /** Trozo visible, en píxeles del juego. */
  x: number;
  y: number;
  columns: number;
  rows: number;
  /** Lo que mide en pantalla un píxel del juego (ancho y alto, px CSS). */
  pixel: [number, number];
  /** `transform` del fotograma, con origen en su esquina superior izquierda. */
  transform: string;
}

/** Lo que tarda en volver a la rejilla de píxeles tras soltarla (s). */
const SNAP_SECONDS = 0.15;
/** Sin pasos de pellizco durante este rato, el zoom ha terminado (ms). */
const SETTLE_MS = 150;
/** Lo que espera con quien acaba de hablar por si sigue (ms), y lo que puede moverse mientras tanto a quien se sigue de normal (píxeles del juego). */
const LINGER_MS = 2500, LINGER_STEP = 8;

/**
 * Cámara de una ventana de pixel art (pura, sin React ni DOM): sigue a alguien, se arrastra y se acerca con dos dedos.
 *
 * Los gestos solo cambian su estado; quien la usa pide `view()` una vez por fotograma y lo escribe entero en el DOM. Si
 * el tamaño fuera por React y la posición por otro lado, o cada dedo pintara lo suyo, la imagen temblaría. Siguiendo a
 * alguien avanza en píxeles del juego enteros; con los dedos, en píxeles de pantalla, y al volver a seguir se ajusta sola.
 */
export function createPixelCamera({ grid: [columns, rows], maxZoom = 3, holdMs = 3000, smoothing = 0.25, deadZone = 0.12 }: PixelCameraOptions) {
  let frame: [number, number] = [0, 0], space: [number, number] = [0, 0], dpr = 1;
  let zoom = 1, x = -1, y = -1;
  /** 0: posición libre; 1: en la rejilla del juego. */
  let snap = 1;
  let heldUntil = 0, pinchedAt = -Infinity, last = 0;

  /** Con quien se está en una conversación: dónde, desde cuándo no habla y dónde estaba entonces a quien se sigue de normal. */
  let talk: { at: [number, number]; since: number; home: [number, number] } | null = null;
  const attend = (now: number, { target, jump, speaker, conversation }: PixelCameraTarget): [number, number] => {
    if (speaker) talk = { at: speaker, since: now, home: target };
    else if (talk && (jump || !conversation || (conversation !== "waiting" && now - talk.since > LINGER_MS) || Math.hypot(target[0] - talk.home[0], target[1] - talk.home[1]) > LINGER_STEP)) talk = null;
    return talk?.at ?? target;
  };

  const measure = (factor: number) => {
    const { scale, viewWidth, viewHeight } = pixelWindowZoom(frame, space, factor);
    const width = viewWidth * scale, height = viewHeight * scale;
    return {
      scale, width, height, columns: (viewWidth / frame[0]) * columns, rows: (viewHeight / frame[1]) * rows,
      px: (frame[0] / columns) * scale, py: (frame[1] / rows) * scale,
      // La ventana va centrada en su hueco.
      left: (space[0] - width) / 2, top: (space[1] - height) / 2,
    };
  };
  const ready = () => frame[0] > 0 && space[0] > 0 && space[1] > 0;
  const smallest = () => pixelWindowLayout(frame, space, 0).scale / pixelWindowLayout(frame, space, 1).scale;
  const drawn = (value: number) => value + (Math.round(value) - value) * snap;
  /** Los dedos la toman desde donde se ve, no desde la posición sin redondear. */
  const grab = (now: number) => { x = drawn(x); y = drawn(y); snap = 0; heldUntil = now + holdMs; };

  return {
    /** Tamaño del fotograma a escala 1 y del hueco (px CSS), y píxeles de pantalla por px CSS. */
    resize(nextFrame: [number, number], nextSpace: [number, number], pixelRatio = 1) { frame = nextFrame; space = nextSpace; dpr = pixelRatio; },
    /** 1 cubre el hueco; más, acerca; 0 enseña el fotograma entero. */
    get zoom() { return zoom; },
    setZoom(factor: number) { zoom = factor; },
    /** Hay un pellizco en curso (o acaba de terminar): aún no conviene repintar lo que dependa del tamaño. */
    pinching: (now: number) => now - pinchedAt < SETTLE_MS,
    drag(dx: number, dy: number, now: number) {
      if (!ready()) return;
      grab(now);
      const v = measure(zoom);
      x = clampPixelWindow(x - dx / v.px, v.columns, columns);
      y = clampPixelWindow(y - dy / v.py, v.rows, rows);
    },
    /** Paso de pellizco (`PinchStep`), con el centro medido desde la esquina del hueco: lo que hay entre los dedos no se mueve. */
    pinch(step: { scale: number; x: number; y: number; dx: number; dy: number }, now: number) {
      if (!ready()) return;
      grab(now);
      pinchedAt = now;
      const min = smallest(), current = Math.max(min, zoom), before = measure(current);
      zoom = Math.min(maxZoom, Math.max(min, current * step.scale));
      const after = measure(zoom);
      const underX = x + (step.x - step.dx - before.left) / before.px, underY = y + (step.y - step.dy - before.top) / before.py;
      x = clampPixelWindow(underX - (step.x - after.left) / after.px, after.columns, columns);
      y = clampPixelWindow(underY - (step.y - after.top) / after.py, after.rows, rows);
    },
    /** Avanza un fotograma. Sin `follow`, se queda donde está. */
    update(now: number, follow?: PixelCameraTarget) {
      const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      if (!ready()) return;
      const v = measure(zoom);
      if (follow) {
        const jump = follow.jump || x < 0, urgent = follow.urgent || Boolean(follow.speaker), target = attend(now, follow);
        if (jump || urgent || now >= heldUntil) {
          const goalX = pixelWindowOffset(target[0], v.columns, columns, Math.max(0, x), v.columns * deadZone);
          const goalY = pixelWindowOffset(target[1], v.rows, rows, Math.max(0, y), v.rows * deadZone);
          const k = jump ? 1 : 1 - Math.exp(-dt / smoothing);
          x = jump ? goalX : x + (goalX - x) * k;
          y = jump ? goalY : y + (goalY - y) * k;
          snap = jump ? 1 : Math.min(1, snap + dt / SNAP_SECONDS);
          if (jump || urgent) heldUntil = 0;
        }
      }
      x = clampPixelWindow(x, v.columns, columns);
      y = clampPixelWindow(y, v.rows, rows);
    },
    /** Lo que toca pintar ahora; null si aún no se ha medido el hueco. */
    view(): PixelCameraView | null {
      if (!ready()) return null;
      const v = measure(zoom), device = (value: number) => Math.round(value * dpr) / dpr;
      const left = clampPixelWindow(drawn(x), v.columns, columns), top = clampPixelWindow(drawn(y), v.rows, rows);
      return {
        scale: v.scale, width: v.width, height: v.height, x: left, y: top, columns: v.columns, rows: v.rows, pixel: [v.px, v.py],
        transform: `translate(${-device(left * v.px)}px, ${-device(top * v.py)}px) scale(${v.scale})`,
      };
    },
  };
}
export type PixelCamera = ReturnType<typeof createPixelCamera>;
