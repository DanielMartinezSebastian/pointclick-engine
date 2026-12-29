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
import { act, evaluateCondition, getGameRuntime, getDialogueState, useDialogueStore, getInputLockState, useDialogStore, useInputLockStore, useInventoryStateStore, usePauseStore, useSceneStore, useWorldStateStore, type GameRuleConfig, type InventorySlotsState } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA, characterHeightAt, getConditionContext, sceneProjection } from "@pointclick-engine/engine-core/advanced";
import { aimAtScene, useChoiceKeys, useSpokenLine, type DialogueChoicesProps, type SpeechBubbleProps, type TouchAim, type VerbMenuProps } from "@pointclick-engine/engine-renderer-r3f";
import { DROP_HIT_SCALE } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { BASS_HOVER, BASS_ITEM_LOOK, BASS_ITEM_USE, type BassHover } from "../../../demo-content/bass-ref";
import actors from "../../../demo-content/bass-ref/actors.json";
import texts from "../../../demo-content/bass-ref/texts.json";
import { useBassPreferences } from "./bassSettings";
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
const CURSORS: Record<"normal" | "cross" | NonNullable<BassHover["exit"]>, { src: string; hot: [number, number] }> = {
  normal: { src: `${MOUSE}/normal.png`, hot: [0, 0] },
  cross: { src: `${MOUSE}/cross.png`, hot: [11, 11] },
  left: { src: `${MOUSE}/left.png`, hot: [11, 11] },
  right: { src: `${MOUSE}/right.png`, hot: [11, 11] },
  up: { src: `${MOUSE}/up.png`, hot: [11, 11] },
  down: { src: `${MOUSE}/down.png`, hot: [11, 11] },
};

// ── Barra de objetos ──────────────────────────────────────────────────────────────────────────────────────────
const MENU = "/assets/demos/bass-ref/menu";
/** Alto de la barra, ancho de sus flechas y de sus casillas, y casillas del original (las 11 entre las flechas). */
const MENU_HEIGHT = 24, ARROW_W = 28, SLOT_W = 24, SLOTS = 11;
/** Margen en el que un clic izquierdo tras el derecho es su eco, no un clic nuevo. */
const ECHO_MS = 250;
/** Icono de cada objeto del juego: normal, iluminado y en la mano (mano cerrada y sobre algo utilizable). */
const icon = (name: string) => ({ icon: `${MENU}/${name}.png`, lit: `${MENU}/${name}-lit.png`, held: `${MENU}/${name}-held.png`, heldOver: `${MENU}/${name}-held-open.png` });
const ICONS: Record<string, { icon: string; lit: string; held: string; heldOver: string }> = {
  magazine: icon("magazine"),
  ticket: icon("ticket"),
  anchor: icon("anchor"),
};
/** Iconos de un objeto: los de la tabla o, si no está, los de `menu/<id>` (el importador los exporta con ese nombre). */
const iconFor = (id: string) => ICONS[id] ?? icon(id);
const menuItems = (slots: InventorySlotsState) => slots.flatMap((s) => (s ? [s.id] : []));

/**
 * Barra en la ventana visible: arriba del todo y con tantas casillas como quepan entre las dos flechas (11 con la
 * pantalla entera, como el original; menos en un móvil), centrada.
 */
function menuLayout([vx, vy, vw]: View) {
  const slots = Math.max(1, Math.min(SLOTS, Math.floor((vw - 2 * ARROW_W) / SLOT_W)));
  const width = 2 * ARROW_W + slots * SLOT_W;
  return { x: Math.round(vx + Math.max(0, (vw - width) / 2)), y: Math.round(vy), slots };
}
type MenuHit = { kind: "left" } | { kind: "right" } | { kind: "slot"; slot: number };
/** Qué hay de la barra bajo el puntero: una flecha, una casilla (0..slots-1) o nada. */
function menuHit([px, py]: [number, number], view: View): MenuHit | null {
  const { x, y, slots } = menuLayout(view);
  if (py < y || py >= y + MENU_HEIGHT) return null;
  if (px >= x && px < x + ARROW_W) return { kind: "left" };
  const slotsEnd = x + ARROW_W + slots * SLOT_W;
  if (px >= x + ARROW_W && px < slotsEnd) return { kind: "slot", slot: Math.floor((px - x - ARROW_W) / SLOT_W) };
  if (px >= slotsEnd && px < slotsEnd + ARROW_W) return { kind: "right" };
  return null;
}

// ── Estado compartido entre el canvas (quien habla) y la capa HTML ────────────────────────────────────────────
/** Trozo visible de la pantalla en píxeles nativos: x, y, ancho y alto. */
type View = [number, number, number, number];
interface SpeechState { id: number; text: string; npc: boolean; feet: [number, number] | null; /** Se está oyendo: sin subtítulos no hace falta escribirla. */ voiced?: boolean }
interface UiState {
  speech: SpeechState | null;
  pointer: [number, number] | null;
  /** Instantes del último clic derecho y del último izquierdo (sin el eco del derecho). */
  rightAt: number;
  leftAt: number;
  menuOpen: boolean;
  /** La abrió su botón: con ratón, no se recoge al apartar el puntero. */
  menuPinned: boolean;
  /** Primer objeto que enseña la barra (las flechas lo mueven). */
  menuScroll: number;
  /** Objeto en la mano (cursor), o null. */
  held: string | null;
  /** Ventana visible: en un móvil, el trozo de sala que sigue a Foster. */
  view: View;
  /** La última entrada fue táctil: sin cursor (no hay puntero que flote). */
  touch: boolean;
  /**
   * Lupa (móvil): el dedo solo apunta, como el ratón sin pulsar, y enseña el nombre de lo que hay debajo. Sin ella,
   * un toque actúa y no deja ningún nombre en pantalla (no se solapa con lo que se dice).
   */
  magnifier: boolean;
  /** Escala de los textos respecto a los píxeles del juego: en el móvil, más pequeños (más letras por línea). */
  textScale: number;
  /** Lo que mide en pantalla un píxel del juego, para el puntero de fuera de la escena; null sin partida montada. */
  pixel: [number, number] | null;
}
let state: UiState = { speech: null, pointer: null, rightAt: -Infinity, leftAt: -Infinity, menuOpen: false, menuPinned: false, menuScroll: 0, held: null, view: [0, 0, W, H], touch: false, magnifier: false, textScale: 1, pixel: null };
const listeners = new Set<() => void>();
const set = (next: Partial<UiState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const useUi = () => useSyncExternalStore(subscribe, () => state, () => state);

/** Ventana visible (píxeles nativos), para que la barra, los textos y las etiquetas queden dentro de ella. */
export const setBassView = (view: View) => {
  if (view.some((v, i) => Math.round(v) !== Math.round(state.view[i]!))) set({ view: view.map(Math.round) as View });
};
/** Tipo de la última entrada: táctil oculta el cursor y la etiqueta del toque se borra sola. */
export const setBassTouch = (touch: boolean) => { if (state.touch !== touch) set({ touch }); };
export const clearBassPointer = () => set({ pointer: null, menuOpen: state.touch ? state.menuOpen : state.menuPinned });
/** Los objetos y el bocadillo pertenecen a la partida que acaba de empezar. */
export const resetBassSession = () => set({ speech: null, pointer: null, held: null, menuOpen: false, menuPinned: false, menuScroll: 0 });
/** Escala del texto (en el móvil, menor). */
export const setBassLayout = (textScale: number) => { if (state.textScale !== textScale) set({ textScale }); };
export const setBassPixel = (pixel: [number, number] | null) => set({ pixel });
export const useBassPixel = () => useUi().pixel;
export const setBassMagnifier = (magnifier: boolean) => set({ magnifier, pointer: null });
export const toggleBassMenu = () => set({ menuOpen: !state.menuOpen, menuPinned: !state.menuOpen, pointer: null });
/** Con el dedo, lo de cerca cuenta como tocado; salvo con la barra de objetos abierta, que va encima de la sala. */
export const bassAim: TouchAim = (x, y, target) => (state.menuOpen ? null : aimAtScene(x, y, target));
/** Suelta el objeto de la mano (vuelve a la barra). */
export const releaseBassItem = () => set({ held: null });
/** Estado de los botones del móvil: lupa, barra abierta y el objeto que se lleva en la mano. */
export function useBassButtons() {
  const { magnifier, menuOpen, held } = useUi();
  const name = useInventoryStateStore((s) => s.slots.find((slot) => slot?.id === held)?.name);
  return { magnifier, menuOpen, held: held && name ? { icon: iconFor(held).icon, name } : null };
}

/** Lo que va haciendo quien juega, para saber qué ayuda le hace falta. */
export function useBassGestures() {
  const { leftAt, rightAt, menuOpen, held, magnifier } = useUi();
  const items = useInventoryStateStore((s) => menuItems(s.slots).length);
  return { leftAt, rightAt, menuOpen, held, magnifier, items };
}

/** Punto de Foster en píxeles nativos (la cámara del motor proyecta a 1600x1152: cinco por columna, seis por fila). */
const FRAME_PROJECTION = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] });
export const playerNative = (): [number, number] => {
  const [x, y] = FRAME_PROJECTION.worldToPixel(useSceneStore.getState().playerPosition);
  return [x / 5, y / 6];
};
/** Altura realmente dibujada, también cuando el juego usa la versión pequeña del protagonista. */
export const playerNativeHeight = () => {
  const { scene, playerPosition } = useSceneStore.getState();
  return scene.depthScale ? characterHeightAt(scene.depthScale, playerPosition[2]) * FRAME_PROJECTION.cos / FRAME_PROJECTION.unit / 6 : 56;
};
const speakerHeight = (speaker: string) => {
  if (speaker === "player") return playerNativeHeight();
  const height = useSceneStore.getState().scene.npcs?.find((npc) => npc.id === speaker)?.height;
  return height !== undefined ? height * FRAME_PROJECTION.cos / FRAME_PROJECTION.unit / 6 : (SPEAKER_HEIGHT[speaker] ?? 56);
};
/**
 * A dónde mirar mientras habla alguien que no es Foster: a media altura de quien habla (sus pies, menos medio
 * cuerpo). La cámara va hasta él si está fuera de la vista y vuelve a Foster al acabar.
 */
export const speakerFocus = (): [number, number] | null => {
  const speech = state.speech;
  if (!speech?.npc || !speech.feet) return null;
  const speaker = useDialogStore.getState().speaker ?? "player";
  return [speech.feet[0], speech.feet[1] - speakerHeight(speaker) / 2];
};

/** Lo que se oye ahora lo dice Foster: en una conversación, la cámara vuelve con él. */
export const fosterTalks = () => state.speech !== null && !state.speech.npc;

// ── Texto hablado ─────────────────────────────────────────────────────────────────────────────────────────────
const feetWorld = new Vector3();

/**
 * Sustituto de `SpeechBubble` (prop `speechBubble`): no pinta nada en 3D. Publica la línea y, cada fotograma, dónde
 * caen en pantalla los pies de quien habla; la capa HTML la dibuja. La línea sale entera (sin tecleo).
 */
export function BassSpeech(props: SpeechBubbleProps) {
  const { text, visible, trigger, anchorPosition } = props;
  const ref = useRef<Group>(null);
  const { camera } = useThree();
  const line = text.trim();

  useEffect(() => {
    if (!visible || !line) return;
    set({ speech: { id: trigger, text: line, npc: anchorPosition !== undefined, feet: null } });
    return () => { if (state.speech?.id === trigger) set({ speech: null }); };
  }, [visible, line, trigger, anchorPosition]);
  const { voiced } = useSpokenLine(props, {
    // Logic::stdSpeak: spTime = letras + 5, con `_numLetters` empezando en 2.
    duration: (said) => ([...said].length + 7) * CYCLE_MS,
    // Lo que dicen otros sin haber quitado el control es charla de fondo: el clic no la salta, hace lo suyo.
    skippable: () => { const { speaker } = useDialogStore.getState(); return !speaker || speaker === "player" || getInputLockState().inputLocked || !!getDialogueState().activeDialogueId; },
  });
  useEffect(() => { if (voiced && state.speech?.id === trigger) set({ speech: { ...state.speech, voiced: true } }); }, [voiced, trigger]);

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
    // Este menú viene del último clic: si fue el derecho, usar. No cuenta el tiempo (Foster puede tardar en llegar).
    const wanted = state.rightAt > state.leftAt ? "use" : "look";
    const verb = verbs.includes(wanted) ? wanted : verbs[0];
    if (verb) onSelect(verb);
    else onClose();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Zona de la escena bajo el puntero (la primera que lo contiene y está activa según sus flags). */
const hoverAt = (sceneId: string, [x, y]: [number, number]) => {
  const scene = useSceneStore.getState();
  const flags = useWorldStateStore.getState().flags, context = getConditionContext();
  for (const npc of scene.scene.npcs ?? []) {
    if ((!npc.verbs && !npc.dialogueId && !npc.useItem) || !evaluateCondition(npc.visibleWhen, getConditionContext())) continue;
    // La misma caja que el clic del motor: el hotspot del NPC (sigue su posición viva), con el margen del volumen clicable.
    const hotspot = scene.scene.hotspots?.find((h) => h.id === npc.id);
    if (!hotspot) continue;
    const [cx, cy, cz] = hotspot.position;
    const [hx, hy] = hotspot.halfSize.map((n) => n * DROP_HIT_SCALE);
    const [left] = FRAME_PROJECTION.worldToPixel([cx - hx!, cy, cz]), [right] = FRAME_PROJECTION.worldToPixel([cx + hx!, cy, cz]);
    const [, top] = FRAME_PROJECTION.worldToPixel([cx, cy + hy!, cz]), [, bottom] = FRAME_PROJECTION.worldToPixel([cx, cy - hy!, cz]);
    if (x >= left / 5 && x <= right / 5 && y >= top / 6 && y <= bottom / 6) {
      const alias = (BASS_HOVER[sceneId] ?? []).find((hover) => hover.hotspotId === npc.id && (!hover.flag || !!flags[hover.flag]) && (!hover.notFlag || !flags[hover.notFlag]) && evaluateCondition(hover.when, context));
      return { box: [0, 0, 0, 0], label: alias?.label ?? npc.name, hotspotId: npc.id } satisfies BassHover;
    }
  }
  return (BASS_HOVER[sceneId] ?? []).find(({ box: [x0, y0, x1, y1], flag, notFlag, when, hotspotId }) => {
    const target = scene.scene.npcs?.find((npc) => npc.id === hotspotId);
    return !target && x >= x0 && x < x1 && y >= y0 && y < y1 && (!flag || !!flags[flag]) && (!notFlag || !flags[notFlag]) && evaluateCondition(when, context);
  });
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
        if ((e.target as Element).closest("[data-page-cursor]")) { if (state.pointer) set({ pointer: null }); return; }
        const pointer = toNative(e, e.currentTarget);
        // Con ratón, la barra baja con el puntero en la fila de arriba (de lo que se ve) y se recoge al salir de su
        // alto. Con el dedo no hay puntero que flote: la abre y la cierra un toque (onPointerDownCapture).
        // Con el dedo, solo apunta la lupa; un toque que actúa no deja el nombre en pantalla.
        if (state.touch) { set({ pointer: state.magnifier ? pointer : null }); return; }
        const top = state.view[1];
        const menuOpen = pointer[1] <= top + 1 ? true : pointer[1] >= top + MENU_HEIGHT ? state.menuPinned : state.menuOpen;
        set({ pointer, menuOpen });
      },
      // El ratón que sale de la pantalla recoge la barra; un dedo «sale» cada vez que se levanta, y no debe.
      onPointerLeave: (e: ReactPointerEvent<HTMLElement>) => {
        if (e.pointerType !== "touch" && !state.touch) set({ pointer: null, menuOpen: state.menuPinned });
      },
      // Los hotspots se activan en `pointerdown` con cualquier botón; la captura llega antes que el canvas: anota el
      // botón (BassVerbs elige "usar" con el derecho) y se queda los clics de la barra y los del objeto en la mano.
      onPointerDownCapture: (e: ReactPointerEvent<HTMLElement>) => {
        // El canvas conserva el clic para saltar una frase, pero la barra no puede
        // seleccionar ni usar objetos mientras un guion tiene el control.
        if (getInputLockState().inputLocked) return;
        const right = e.button === 2;
        // El clic derecho se repite como izquierdo al instante: ese eco no cuenta como clic izquierdo.
        const now = performance.now();
        if (right) set({ rightAt: now });
        else if (now - state.rightAt > ECHO_MS) set({ leftAt: now });
        const pointer = toNative(e, e.currentTarget);
        const swallow = () => { e.stopPropagation(); e.preventDefault(); };
        if (state.menuOpen) {
          const hit = menuHit(pointer, state.view);
          if (hit) {
            swallow();
            const items = menuItems(useInventoryStateStore.getState().slots);
            const { slots } = menuLayout(state.view);
            const maxScroll = Math.max(0, items.length - slots);
            // Las flechas desplazan la fila de objetos de uno en uno.
            if (hit.kind === "left") set({ menuScroll: Math.max(0, state.menuScroll - 1) });
            else if (hit.kind === "right") set({ menuScroll: Math.min(maxScroll, state.menuScroll + 1) });
            else {
              const item = items[state.menuScroll + hit.slot];
              // Con un objeto en la mano, pulsar otro intenta juntarlos; con el derecho se mira.
              if (item && right && BASS_ITEM_LOOK[item]) { set({ menuOpen: false, menuPinned: false }); void getGameRuntime()?.runScript([act.say(BASS_ITEM_LOOK[item])]); }
              else if (item && !right && state.held && state.held !== item) { getGameRuntime()?.executeCommand({ type: "inventory:combine", itemId: state.held, withItemId: item }); set({ held: null }); }
              else if (item && !right && BASS_ITEM_USE.has(item)) { set({ menuOpen: false, menuPinned: false }); getGameRuntime()?.executeCommand({ type: "inventory:use", itemId: item }); }
              else if (item && !right) set({ held: item, menuOpen: false, menuPinned: false });
            }
            return;
          }
          // Con el dedo, un toque fuera de la barra solo la recoge.
          if (state.touch) { swallow(); set({ menuOpen: false }); return; }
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
  const locked = useInputLockStore((s) => s.inputLocked);
  const paused = usePauseStore((s) => s.paused);
  const choosing = useDialogueStore((s) => s.choices.length > 0);
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); }, []);
  const { speech, pointer, menuOpen, menuScroll, held, view, touch, magnifier, textScale: ts } = useUi();
  const { subtitles } = useBassPreferences();
  const [viewX, viewY, viewW] = view;
  const sceneId = useSceneStore((s) => s.sceneId);
  // Quien habla (id del NPC; sin él, el jugador): su color de texto y su alto, para ponerlo sobre su cabeza.
  const speaker = useDialogStore((s) => s.speaker) ?? "player";
  const slots = useInventoryStateStore((s) => s.slots);
  const phrases = useMemo(() => new Map(rules.map((r) => [r.key, r.phrases[0] ?? r.key])), [rules]);
  const items = menuItems(slots);
  const names = new Map(slots.flatMap((s) => (s ? [[s.id, s.name] as const] : [])));
  const bar = menuLayout(view);
  const hit = menuOpen && pointer ? menuHit(pointer, view) : null;
  const litSlot = hit?.kind === "slot" ? hit.slot : -1;
  const litItem = litSlot >= 0 ? items[menuScroll + litSlot] : undefined;
  // En una ventana estrecha (móvil en vertical), los bloques de texto se parten a lo que se ve. En el móvil, además,
  // la fuente se pinta a `ts` del tamaño de los píxeles del juego: mismas letras, más pequeñas y más por línea.
  // Anchos en píxeles de la fuente; en pantalla miden `ancho * ts` píxeles del juego.
  const speechWidth = Math.floor(Math.min(SPEECH_WIDTH, (viewW - 2) / ts));
  const pointerWidth = Math.floor(Math.min(POINTER_WIDTH, (viewW - 2) / ts));

  const speechImage = useMemo(() => {
    if (!font || !speech || (speech.voiced && !subtitles)) return null;
    const block = renderBassText(font, speech.text, speechWidth, SPEECH_COLORS[speaker] ?? font.colors.pointer, "center");
    return { src: block.canvas.toDataURL(), height: block.height };
  }, [font, speech?.id, speech?.text, speech?.voiced, subtitles, speaker, speechWidth]); // eslint-disable-line react-hooks/exhaustive-deps

  // Con la barra abierta, el puntero sobre ella solo ve sus objetos.
  const overMenu = hit !== null;
  const hover = pointer && !overMenu ? hoverAt(sceneId, pointer) : undefined;
  const labelKey = overMenu ? (litItem ? names.get(litItem) : undefined) : hover?.label;
  const label = labelKey ? phrases.get(labelKey) ?? labelKey : null;
  const labelImage = useMemo(() => {
    if (!font || !label) return null;
    const block = renderBassText(font, label, pointerWidth, font.colors.pointer, "left");
    return { src: block.canvas.toDataURL(), height: block.height, textWidth: block.textWidth };
  }, [font, label, pointerWidth]);
  // En la mano, el objeto (con la mira sobre algo que se puede usar); si no, la flecha o la de salida.
  const heldIcon = held ? iconFor(held) : undefined;
  const cursor = heldIcon
    ? { src: hover?.hotspotId ? heldIcon.heldOver : heldIcon.held, hot: [5, 5] as [number, number] }
    : CURSORS[hover?.exit ?? "normal"];

  let speechPos: [number, number] | null = null;
  if (speech?.feet && speechImage) {
    // stdSpeak: centrado sobre el sprite y dentro de la pantalla (de lo que se ve); 6 píxeles por encima de su cabeza.
    const x = Math.min(Math.max(viewX, speech.feet[0] - (speechWidth * ts) / 2), viewX + viewW - speechWidth * ts);
    const y = Math.max(viewY, speech.feet[1] - speakerHeight(speaker) - 6 - speechImage.height * ts);
    speechPos = [Math.round(x), y];
  }
  // fnPointerText: a la derecha del puntero (+13, -10) o, pasada la columna 150, a su izquierda; en una ventana
  // estrecha, pasada su mitad, y siempre dentro de ella.
  const flipAt = viewW < W ? viewX + viewW / 2 : 150;
  const labelX = pointer && labelImage
    // La mira de la lupa está centrada en el dedo: a su izquierda, el nombre se aparta lo mismo que a la derecha.
    ? Math.min(Math.max(viewX, pointer[0] < flipAt ? pointer[0] + 13 : pointer[0] - (touch ? 13 : 8) - labelImage.textWidth * ts), viewX + viewW - labelImage.textWidth * ts)
    : 0;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 5 }}>
      {menuOpen && !locked && (
        // fnStartMenu: flecha izquierda, las casillas que quepan (los objetos desde `menuScroll` y, detrás, casillas
        // vacías) y flecha derecha, arriba de lo que se ve.
        <>
          <NativeImage src={`${MENU}/arrow-left.png`} x={bar.x} y={bar.y} w={ARROW_W} h={MENU_HEIGHT} />
          {Array.from({ length: bar.slots }, (_, i) => {
            const item = items[menuScroll + i];
            const icon = item ? iconFor(item) : undefined;
            const src = icon ? (i === litSlot ? icon.lit : icon.icon) : `${MENU}/blank.png`;
            return <NativeImage key={i} src={src} x={bar.x + ARROW_W + i * SLOT_W} y={bar.y} w={SLOT_W} h={MENU_HEIGHT} />;
          })}
          <NativeImage src={`${MENU}/arrow-right.png`} x={bar.x + ARROW_W + bar.slots * SLOT_W} y={bar.y} w={ARROW_W} h={MENU_HEIGHT} />
        </>
      )}
      {speechPos && speechImage && <NativeImage src={speechImage.src} x={speechPos[0]} y={speechPos[1]} w={speechWidth * ts} h={speechImage.height * ts} />}
      {pointer && labelImage && !locked && (
        <NativeImage src={labelImage.src} x={labelX} y={Math.max(viewY, pointer[1] - 10)} w={pointerWidth * ts} h={labelImage.height * ts} />
      )}
      {/* Eligiendo qué decir también hay puntero, aunque el guion tenga el control. */}
      {pointer && !touch && (!locked || choosing) && !paused && <NativeImage src={cursor.src} x={pointer[0] - cursor.hot[0]} y={pointer[1] - cursor.hot[1]} w={22} h={22} />}
      {/* Lupa: la mira del juego donde apunta el dedo. */}
      {pointer && touch && magnifier && <NativeImage src={CURSORS.cross.src} x={pointer[0] - 11} y={pointer[1] - 11} w={22} h={22} />}
    </div>
  );
}

// ── Selector de diálogo ───────────────────────────────────────────────────────────────────────────────────────
/** Texto de una opción: las claves `t.<n>` son textos del juego (texts.json). */
const choiceText = (text: string, phrases: Map<string, string>) => phrases.get(text)
  ?? (/^t\.\d+$/.test(text) ? (texts as Record<string, string>)[text.slice(2)] ?? text : text);

/**
 * Selector de diálogo del juego (Logic::fnChooser), en la prop `dialogueChoices`: las opciones arriba, una por línea
 * de 12 píxeles a todo el ancho, en gris (241) sobre un tramado; la que está bajo el puntero, en blanco. En una
 * ventana estrecha, arriba de lo que se ve y partidas a su ancho.
 */
export function BassChoices({ choices, onChoose, rules = [] }: DialogueChoicesProps & { rules?: GameRuleConfig[] }) {
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); }, []);
  const { pointer, view, textScale: ts } = useUi();
  // Arriba de lo que se ve, como la barra de objetos.
  const [viewX, viewY, viewW] = view;
  // Ancho de las líneas en píxeles de la fuente (en pantalla, `* ts`).
  const lineWidth = Math.floor(viewW / ts);
  const phrases = useMemo(() => new Map(rules.map((rule) => [rule.key, rule.phrases[0] ?? rule.key])), [rules]);
  const rows = useMemo(() => {
    if (!font) return [];
    let y = 0;
    return choices.map((choice) => {
      const text = choiceText(choice.text, phrases);
      const normal = renderChooserLine(font, text, "#9a9a9a", undefined, lineWidth);
      const lit = renderChooserLine(font, text, "#ffffff", undefined, lineWidth);
      const row = { index: choice.index, text, y, height: normal.height * ts, normal: normal.canvas.toDataURL(), lit: lit.canvas.toDataURL() };
      // Una bajo otra, sin hueco (con el texto reducido, la fila mide su alto escalado).
      y += row.height;
      return row;
    });
  }, [font, choices, lineWidth, ts, phrases]);
  const paused = usePauseStore((s) => s.paused), [active, setActive] = useChoiceKeys(choices, onChoose, { enabled: !paused });
  // Manda lo último que se ha movido: el ratón, al llegar a otra frase, o el teclado.
  const hovered = pointer ? rows.findIndex((r) => pointer[1] >= viewY + r.y && pointer[1] < viewY + r.y + r.height) : -1;
  useEffect(() => { if (hovered >= 0) setActive(hovered); }, [hovered, setActive]);
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 4, pointerEvents: "none" }}>
      {rows.map((row, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={row.index}
          alt={row.text}
          role="button"
          aria-current={i === active}
          src={i === active ? row.lit : row.normal}
          onClick={() => onChoose(row.index)}
          style={{ ...pixelated, pointerEvents: "auto", left: pct(viewX, W), top: pct(viewY + row.y, H), width: pct(lineWidth * ts, W), height: pct(row.height, H) }}
        />
      ))}
    </div>
  );
}
