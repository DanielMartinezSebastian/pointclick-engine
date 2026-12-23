"use client";
// Interfaz al estilo de Beneath a Steel Sky sobre el motor:
// - Texto hablado sobre la cabeza (Logic::stdSpeak): bloque de 128 píxeles centrado sobre quien habla, 6 por encima
//   de su sprite y dentro de la pantalla, con la fuente y el color del juego. Dura (letras + 7) ciclos de 80 ms.
// - Cursor del juego (Mouse::spriteMouse) y, sobre un objeto, su nombre junto al puntero (Text::fnPointerText).
// - Clic izquierdo mira y derecho usa, sin menú de verbos.
// - Barra de objetos arriba (Logic::fnStartMenu): baja al llevar el puntero a la primera fila y se recoge al salir
//   de ella; un clic coge el objeto (el cursor pasa a ser él) y el siguiente clic sobre un hotspot lo usa ahí.
// Todo se dibuja en píxeles nativos (320x192) sobre el canvas, ampliado sin suavizado.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Vector3, type Group } from "three";
import { DEFAULT_SCENE_CAMERA, sceneProjection, getGameRuntime, useDialogStore, useInventoryStateStore, useSceneStore, useWorldStateStore, type GameRuleConfig, type InventorySlotsState } from "@pointclick-engine/engine-core";
import { registerSpeechSkip, type DialogueChoicesProps, type SpeechBubbleProps, type VerbMenuProps } from "@pointclick-engine/engine-renderer-r3f";
import { BASS_HOVER, type BassHover } from "../../../demo-content/bass-ref";
import actors from "../../../demo-content/bass-ref/actors.json";
import texts from "../../../demo-content/bass-ref/texts.json";
import { loadBassFont, renderBassText, renderChooserLine, type BassFont } from "./bassText";
import { SPEECH_COLORS } from "./characters";

const W = 320, H = 192;
const SPEECH_WIDTH = 128, POINTER_WIDTH = 128;
/** Alto de Foster (píxeles nativos): el texto va 6 por encima de su cabeza. */
const SPEAKER_HEIGHT: Record<string, number> = Object.fromEntries(
  Object.entries(actors.actors).map(([id, a]) => [id === "foster" ? "player" : id, a.size[1]]),
);
const CYCLE_MS = 80;
const MOUSE = "/assets/demos/bass-ref/mouse";
const CURSORS: Record<"normal" | NonNullable<BassHover["exit"]>, { src: string; hot: [number, number] }> = {
  normal: { src: `${MOUSE}/normal.png`, hot: [0, 0] },
  left: { src: `${MOUSE}/left.png`, hot: [11, 11] },
  right: { src: `${MOUSE}/right.png`, hot: [11, 11] },
  up: { src: `${MOUSE}/up.png`, hot: [11, 11] },
  down: { src: `${MOUSE}/down.png`, hot: [11, 11] },
};

// ── Barra de objetos ──────────────────────────────────────────────────────────────────────────────────────────
const MENU = "/assets/demos/bass-ref/menu";
/** Alto de la barra y posición de sus 11 casillas de 24 (entre las dos flechas de 28). */
const MENU_HEIGHT = 24, SLOT_X = 28, SLOT_W = 24, SLOTS = 11;
/** Icono de cada objeto del juego: normal, iluminado y en la mano (mano cerrada y sobre algo utilizable). */
const icon = (name: string) => ({ icon: `${MENU}/${name}.png`, lit: `${MENU}/${name}-lit.png`, held: `${MENU}/${name}-held.png`, heldOver: `${MENU}/${name}-held-open.png` });
const ICONS: Record<string, { icon: string; lit: string; held: string; heldOver: string }> = {
  magazine: icon("magazine"),
  ticket: icon("ticket"),
  anchor: icon("anchor"),
};
const menuItems = (slots: InventorySlotsState) => slots.flatMap((s) => (s ? [s.id] : []));
/** Casilla bajo el puntero (0-10), o -1 fuera de ellas. */
const slotAt = ([x, y]: [number, number]) => (y < MENU_HEIGHT && x >= SLOT_X && x < SLOT_X + SLOTS * SLOT_W ? Math.floor((x - SLOT_X) / SLOT_W) : -1);

// ── Estado compartido entre el canvas (quien habla) y la capa HTML ────────────────────────────────────────────
interface SpeechState { id: number; text: string; npc: boolean; feet: [number, number] | null }
interface UiState {
  speech: SpeechState | null;
  pointer: [number, number] | null;
  /** Instante del último clic derecho. */
  rightAt: number;
  menuOpen: boolean;
  /** Objeto en la mano (cursor), o null. */
  held: string | null;
  /** Trozo visible de la pantalla (x inicial y ancho, píxeles nativos): la ventana que sigue a Foster en vertical. */
  view: [number, number];
  /** La última entrada fue táctil: sin cursor (no hay puntero que flote). */
  touch: boolean;
  /** Selector de diálogo abierto: sus líneas ocupan todo el ancho, así que la ventana enseña la sala entera. */
  choosing: boolean;
}
let state: UiState = { speech: null, pointer: null, rightAt: -Infinity, menuOpen: false, held: null, view: [0, W], touch: false, choosing: false };
const listeners = new Set<() => void>();
const set = (next: Partial<UiState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const useUi = () => useSyncExternalStore(subscribe, () => state, () => state);

/** Ventana visible (píxeles nativos), para que textos y etiquetas no se salgan de ella. */
export const setBassView = (x: number, width: number) => {
  if (Math.round(state.view[0]) !== Math.round(x) || Math.round(state.view[1]) !== Math.round(width)) set({ view: [x, width] });
};
/** Tipo de la última entrada: táctil oculta el cursor y la etiqueta del toque se borra sola. */
export const setBassTouch = (touch: boolean) => { if (state.touch !== touch) set({ touch }); };
export const clearBassPointer = () => set({ pointer: null, menuOpen: false });
export const useBassChoosing = () => useUi().choosing;

/** Columna de Foster en píxeles nativos (la cámara del motor proyecta a 1600x1152, cinco por píxel). */
const FRAME_PROJECTION = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] });
export const playerNativeX = () => FRAME_PROJECTION.worldToPixel(useSceneStore.getState().playerPosition)[0] / 5;

/**
 * Objetos para táctil, fuera de la pantalla del juego (en vertical, bajo ella): no hay puntero que suba a la fila de
 * arriba para abrir la barra. Un toque coge el objeto (como un clic en la barra) y otro lo suelta.
 */
export function BassInventoryStrip({ className }: { className?: string }) {
  const { held } = useUi();
  const slots = useInventoryStateStore((s) => s.slots);
  const items = menuItems(slots);
  const names = new Map(slots.flatMap((s) => (s ? [[s.id, s.name] as const] : [])));
  return (
    <div className={className} role="toolbar" aria-label="Objetos">
      {items.length === 0 && <span>Sin objetos</span>}
      {items.map((id) => {
        const icon = ICONS[id];
        return (
          <button key={id} type="button" aria-pressed={held === id} aria-label={names.get(id) ?? id}
            onClick={() => set({ held: held === id ? null : id, menuOpen: false })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {icon && <img alt="" src={held === id ? icon.lit : icon.icon} />}
          </button>
        );
      })}
    </div>
  );
}

// ── Texto hablado ─────────────────────────────────────────────────────────────────────────────────────────────
const feetWorld = new Vector3();

/**
 * Sustituto de `SpeechBubble` (prop `speechBubble`): no pinta nada en 3D. Publica la línea y, cada fotograma, dónde
 * caen en pantalla los pies de quien habla; la capa HTML la dibuja. La línea sale entera (sin tecleo).
 */
export function BassSpeech({ text, visible, trigger, onDismiss, persistent, onTypingDone, anchorPosition }: SpeechBubbleProps) {
  const ref = useRef<Group>(null);
  const { camera } = useThree();
  const callbacks = useRef({ onDismiss, onTypingDone, persistent });
  useEffect(() => { callbacks.current = { onDismiss, onTypingDone, persistent }; }, [onDismiss, onTypingDone, persistent]);
  const line = text.trim();

  useEffect(() => {
    if (!visible || !line) return;
    set({ speech: { id: trigger, text: line, npc: anchorPosition !== undefined, feet: null } });
    callbacks.current.onTypingDone?.(trigger);
    let closed = false;
    const close = () => {
      if (closed || callbacks.current.persistent) return;
      closed = true;
      callbacks.current.onDismiss?.();
    };
    // Logic::stdSpeak: spTime = letras + 5, con `_numLetters` empezando en 2.
    const timer = window.setTimeout(close, ([...line].length + 7) * CYCLE_MS);
    const off = registerSpeechSkip(close);
    return () => {
      window.clearTimeout(timer);
      off();
      if (state.speech?.id === trigger) set({ speech: null });
    };
  }, [visible, line, trigger, anchorPosition]);

  useFrame(() => {
    const speech = state.speech;
    if (!ref.current || !visible || speech?.id !== trigger) return;
    // Pies de quien habla: el grupo está en el centro de su cuerpo y los pies, 0,95 por debajo.
    ref.current.getWorldPosition(feetWorld);
    feetWorld.y -= 0.95;
    feetWorld.project(camera);
    const x = Math.round(((feetWorld.x + 1) / 2) * W), y = Math.round(((1 - feetWorld.y) / 2) * H);
    if (speech.feet?.[0] !== x || speech.feet?.[1] !== y) set({ speech: { ...speech, feet: [x, y] } });
  });

  return <group ref={ref} />;
}

// ── Verbos ────────────────────────────────────────────────────────────────────────────────────────────────────
/** Sin menú: el botón con el que se hizo clic elige el verbo (izquierdo mira, derecho usa). */
export function BassVerbs({ verbs, onSelect, onClose }: VerbMenuProps) {
  const selected = useRef(false);
  useEffect(() => {
    // Strict Mode repite el efecto de montaje: un gesto solo debe lanzar un guion.
    if (selected.current) return;
    selected.current = true;
    // El clic derecho se repite como izquierdo al instante: si fue hace nada, este menú viene de él.
    const wanted = performance.now() - state.rightAt < 500 ? "use" : "look";
    const verb = verbs.includes(wanted) ? wanted : verbs[0];
    if (verb) onSelect(verb);
    else onClose();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Zona de la escena bajo el puntero (la primera que lo contiene y está activa según sus flags). */
const hoverAt = (sceneId: string, [x, y]: [number, number]) => {
  const scene = useSceneStore.getState();
  const joey = scene.npcPositions.joey ?? scene.scene.npcs?.find((n) => n.id === "joey")?.position;
  if (joey) {
    const [px, py] = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] }).worldToPixel([joey[0], joey[1] - 0.95, joey[2]]);
    if (Math.abs(x - px / 5) <= 10 && y >= py / 6 - SPEAKER_HEIGHT.joey! && y <= py / 6) {
      return { box: [0, 0, 0, 0], label: "bass.joey", hotspotId: "joey" } satisfies BassHover;
    }
  }
  const flags = useWorldStateStore.getState().flags;
  return (BASS_HOVER[sceneId] ?? []).find(({ box: [x0, y0, x1, y1], flag, notFlag }) =>
    x >= x0 && x < x1 && y >= y0 && y < y1 && (!flag || !!flags[flag]) && (!notFlag || !flags[notFlag]));
};

// ── Entrada del ratón sobre el escenario ──────────────────────────────────────────────────────────────────────
/** Manejadores para el contenedor del escenario: puntero en píxeles nativos y clic derecho como "usar". */
export function useBassPointer() {
  return useMemo(() => {
    const toNative = (e: ReactPointerEvent<HTMLElement>, el: HTMLElement): [number, number] => {
      const r = el.getBoundingClientRect();
      return [Math.floor(((e.clientX - r.left) / r.width) * W), Math.floor(((e.clientY - r.top) / r.height) * (H + 8))];
    };
    return {
      onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
        const pointer = toNative(e, e.currentTarget);
        // La barra baja con el puntero en la fila de arriba y se recoge al salir de su alto.
        const menuOpen = pointer[1] <= 1 ? true : pointer[1] >= MENU_HEIGHT ? false : state.menuOpen;
        set({ pointer, menuOpen });
      },
      onPointerLeave: () => set({ pointer: null, menuOpen: false }),
      // Los hotspots se activan en `pointerdown` con cualquier botón; la captura llega antes que el canvas: anota el
      // botón (BassVerbs elige "usar" con el derecho) y se queda los clics de la barra y los del objeto en la mano.
      onPointerDownCapture: (e: ReactPointerEvent<HTMLElement>) => {
        const right = e.button === 2;
        set({ rightAt: right ? performance.now() : -Infinity });
        const pointer = toNative(e, e.currentTarget);
        const swallow = () => { e.stopPropagation(); e.preventDefault(); };
        if (state.menuOpen && pointer[1] < MENU_HEIGHT) {
          swallow();
          const item = menuItems(useInventoryStateStore.getState().slots)[slotAt(pointer)];
          if (item && !right) set({ held: item, menuOpen: false });
          return;
        }
        if (!state.held) return;
        if (right) { swallow(); set({ held: null }); return; }
        const target = hoverAt(useSceneStore.getState().sceneId, pointer);
        if (!target?.hotspotId) return; // sobre el suelo anda, con el objeto aún en la mano
        swallow();
        getGameRuntime()?.executeCommand({ type: "hotspot:interact", hotspotId: target.hotspotId, verb: "useItem", itemId: state.held });
        set({ held: null });
      },
      onContextMenu: (e: ReactMouseEvent<HTMLElement>) => e.preventDefault(),
    };
  }, []);
}

// ── Capa HTML ─────────────────────────────────────────────────────────────────────────────────────────────────
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const pixelated = { position: "absolute", imageRendering: "pixelated", pointerEvents: "none" } as const;

function NativeImage({ src, x, y, w, h }: { src: string; x: number; y: number; w: number; h: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" src={src} style={{ ...pixelated, left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H) }} />;
}

/** Texto hablado, nombre bajo el cursor y cursor, en píxeles nativos. Va en la prop `overlay` del viewport. */
export function BassOverlay({ rules }: { rules: GameRuleConfig[] }) {
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); }, []);
  const { speech, pointer, menuOpen, held, view, touch } = useUi();
  const [viewX, viewW] = view;
  const sceneId = useSceneStore((s) => s.sceneId);
  // Quien habla (id del NPC; sin él, el jugador): su color de texto y su alto, para ponerlo sobre su cabeza.
  const speaker = useDialogStore((s) => s.speaker) ?? "player";
  const slots = useInventoryStateStore((s) => s.slots);
  const phrases = useMemo(() => new Map(rules.map((r) => [r.key, r.phrases[0] ?? r.key])), [rules]);
  const items = menuItems(slots);
  const names = new Map(slots.flatMap((s) => (s ? [[s.id, s.name] as const] : [])));
  const litSlot = menuOpen && pointer ? slotAt(pointer) : -1;
  const litItem = litSlot >= 0 ? items[litSlot] : undefined;

  const speechImage = useMemo(() => {
    if (!font || !speech) return null;
    const block = renderBassText(font, speech.text, SPEECH_WIDTH, SPEECH_COLORS[speaker] ?? font.colors.pointer, "center");
    return { src: block.canvas.toDataURL(), height: block.height };
  }, [font, speech?.id, speech?.text, speaker]); // eslint-disable-line react-hooks/exhaustive-deps

  // Con la barra abierta, el puntero sobre ella solo ve sus objetos.
  const overMenu = menuOpen && pointer !== null && pointer[1] < MENU_HEIGHT;
  const hover = pointer && !overMenu ? hoverAt(sceneId, pointer) : undefined;
  const labelKey = overMenu ? (litItem ? names.get(litItem) : undefined) : hover?.label;
  const label = labelKey ? phrases.get(labelKey) ?? labelKey : null;
  const labelImage = useMemo(() => {
    if (!font || !label) return null;
    const block = renderBassText(font, label, POINTER_WIDTH, font.colors.pointer, "left");
    return { src: block.canvas.toDataURL(), height: block.height, textWidth: block.textWidth };
  }, [font, label]);
  // En la mano, el objeto (con la mira sobre algo que se puede usar); si no, la flecha o la de salida.
  const heldIcon = held ? ICONS[held] : undefined;
  const cursor = heldIcon
    ? { src: hover?.hotspotId ? heldIcon.heldOver : heldIcon.held, hot: [5, 5] as [number, number] }
    : CURSORS[hover?.exit ?? "normal"];

  let speechPos: [number, number] | null = null;
  if (speech?.feet && speechImage) {
    // stdSpeak: centrado sobre el sprite y dentro de la pantalla; 6 píxeles por encima de su cabeza. Con la ventana
    // de vertical, dentro de lo que se ve.
    const left = Math.max(0, viewX), right = Math.min(W, viewX + Math.max(viewW, SPEECH_WIDTH));
    const x = Math.min(Math.max(left, speech.feet[0] - SPEECH_WIDTH / 2), right - SPEECH_WIDTH);
    const y = Math.max(0, speech.feet[1] - (SPEAKER_HEIGHT[speaker] ?? 56) - 6 - speechImage.height);
    speechPos = [x, y];
  }

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 5 }}>
      {menuOpen && (
        // fnStartMenu: flecha izquierda, 11 casillas (los objetos y, detrás, casillas vacías) y flecha derecha.
        <>
          <NativeImage src={`${MENU}/arrow-left.png`} x={0} y={0} w={SLOT_X} h={MENU_HEIGHT} />
          {Array.from({ length: SLOTS }, (_, i) => {
            const icon = items[i] ? ICONS[items[i]!] : undefined;
            const src = icon ? (i === litSlot ? icon.lit : icon.icon) : `${MENU}/blank.png`;
            return <NativeImage key={i} src={src} x={SLOT_X + i * SLOT_W} y={0} w={SLOT_W} h={MENU_HEIGHT} />;
          })}
          <NativeImage src={`${MENU}/arrow-right.png`} x={SLOT_X + SLOTS * SLOT_W} y={0} w={SLOT_X} h={MENU_HEIGHT} />
        </>
      )}
      {speechPos && speechImage && <NativeImage src={speechImage.src} x={speechPos[0]} y={speechPos[1]} w={SPEECH_WIDTH} h={speechImage.height} />}
      {pointer && labelImage && (
        // fnPointerText: a la derecha del puntero (+13, -10) o, pasada la columna 150, a su izquierda (con la
        // ventana de vertical, pasada su mitad).
        <NativeImage
          src={labelImage.src}
          x={pointer[0] < (viewW < W ? viewX + viewW / 2 : 150) ? pointer[0] + 13 : pointer[0] - 8 - labelImage.textWidth}
          y={Math.max(0, pointer[1] - 10)}
          w={POINTER_WIDTH}
          h={labelImage.height}
        />
      )}
      {pointer && !touch && <NativeImage src={cursor.src} x={pointer[0] - cursor.hot[0]} y={pointer[1] - cursor.hot[1]} w={22} h={22} />}
    </div>
  );
}

// ── Selector de diálogo ───────────────────────────────────────────────────────────────────────────────────────
/** Texto de una opción: las claves `t.<n>` son textos del juego (texts.json). */
const choiceText = (text: string) => (/^t\.\d+$/.test(text) ? (texts as Record<string, string>)[text.slice(2)] ?? text : text);

/**
 * Selector de diálogo del juego (Logic::fnChooser), en la prop `dialogueChoices`: las opciones arriba, una por línea
 * de 12 píxeles a todo el ancho, en gris (241) sobre un tramado; la que está bajo el puntero, en blanco.
 */
export function BassChoices({ choices, onChoose }: DialogueChoicesProps) {
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); }, []);
  const { pointer } = useUi();
  useEffect(() => {
    set({ choosing: true });
    return () => set({ choosing: false });
  }, []);
  const rows = useMemo(() => {
    if (!font) return [];
    let y = 0;
    return choices.map((choice) => {
      const normal = renderChooserLine(font, choiceText(choice.text), "#9a9a9a");
      const lit = renderChooserLine(font, choiceText(choice.text), "#ffffff");
      const row = { index: choice.index, y, height: normal.height, normal: normal.canvas.toDataURL(), lit: lit.canvas.toDataURL() };
      y += normal.height;
      return row;
    });
  }, [font, choices]);
  const hovered = pointer ? rows.find((r) => pointer[1] >= r.y && pointer[1] < r.y + r.height) : undefined;
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 4, pointerEvents: "none" }}>
      {rows.map((row) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={row.index}
          alt=""
          src={row === hovered ? row.lit : row.normal}
          onClick={() => onChoose(row.index)}
          style={{ ...pixelated, pointerEvents: "auto", left: 0, top: pct(row.y, H), width: "100%", height: pct(row.height, H) }}
        />
      ))}
    </div>
  );
}
