"use client";
// Interface in the style of Beneath a Steel Sky over the engine:
// - Spoken text over the head (Logic::stdSpeak): a block of 128 pixels centred on the speaker, 6 above their sprite and inside the screen, in the
//   game's font and colour. It lasts (letters + 7) cycles of 80 ms.
// - Cursor of the game (Mouse::spriteMouse) and, over an object, its name next to the pointer (Text::fnPointerText).
// - Left click looks and right click uses, without a verb menu.
// - Bar of objects at the top (Logic::fnStartMenu): it comes down on taking the pointer to the first row and goes back up on leaving it; a click
//   takes the object (it becomes the cursor), and the next click on a hotspot uses it there.
// Everything is drawn in native pixels (320x192) over the canvas, scaled up without smoothing.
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
import { CURSORS } from "./cursors";
import { loadBassFont, renderBassText, renderChooserLine, type BassFont } from "./bassText";
import { SPEECH_COLORS } from "./characters";

const W = 320, H = 192;
const SPEECH_WIDTH = 128, POINTER_WIDTH = 128;
/** Foster's height (native pixels): the text goes 6 above their head. */
const SPEAKER_HEIGHT: Record<string, number> = Object.fromEntries(
  Object.entries(actors.actors).map(([id, a]) => [id === "foster" ? "player" : id, a.size[1]]),
);
const CYCLE_MS = 80;

// ── Bar of objects ────────────────────────────────────────────────────────────────────────────────────────────
const MENU = "/assets/demos/bass-ref/menu";
/** Height of the bar, width of its arrows and its cells, and cells of the original (the 11 between the arrows). */
const MENU_HEIGHT = 24, ARROW_W = 28, SLOT_W = 24, SLOTS = 11;
/** Margin in which a left click after the right one is its echo, not a new click. */
const ECHO_MS = 250;
/** Icon of each object of the game: normal, lit and in the hand (closed hand, and over something usable). */
const icon = (name: string) => ({ icon: `${MENU}/${name}.png`, lit: `${MENU}/${name}-lit.png`, held: `${MENU}/${name}-held.png`, heldOver: `${MENU}/${name}-held-open.png` });
const ICONS: Record<string, { icon: string; lit: string; held: string; heldOver: string }> = {
  magazine: icon("magazine"),
  ticket: icon("ticket"),
  anchor: icon("anchor"),
};
/** Icons of an object: those of the table or, if it is missing, those of `menu/<id>` (the importer exports them with that name). */
const iconFor = (id: string) => ICONS[id] ?? icon(id);
const menuItems = (slots: InventorySlotsState) => slots.flatMap((s) => (s ? [s.id] : []));

/**
 * The bar in the visible window: at the very top and with as many cells as fit between the two arrows (11 with the whole screen, like the original;
 * fewer on a phone), centred.
 */
function menuLayout([vx, vy, vw]: View) {
  const slots = Math.max(1, Math.min(SLOTS, Math.floor((vw - 2 * ARROW_W) / SLOT_W)));
  const width = 2 * ARROW_W + slots * SLOT_W;
  return { x: Math.round(vx + Math.max(0, (vw - width) / 2)), y: Math.round(vy), slots };
}
type MenuHit = { kind: "left" } | { kind: "right" } | { kind: "slot"; slot: number };
/** What there is of the bar under the pointer: an arrow, a cell (0..slots-1) or nothing. */
function menuHit([px, py]: [number, number], view: View): MenuHit | null {
  const { x, y, slots } = menuLayout(view);
  if (py < y || py >= y + MENU_HEIGHT) return null;
  if (px >= x && px < x + ARROW_W) return { kind: "left" };
  const slotsEnd = x + ARROW_W + slots * SLOT_W;
  if (px >= x + ARROW_W && px < slotsEnd) return { kind: "slot", slot: Math.floor((px - x - ARROW_W) / SLOT_W) };
  if (px >= slotsEnd && px < slotsEnd + ARROW_W) return { kind: "right" };
  return null;
}

// ── State shared by the canvas (who speaks) and the HTML layer ────────────────────────────────────────────────
/** Visible piece of the screen in native pixels: x, y, width and height. */
type View = [number, number, number, number];
interface SpeechState { id: number; text: string; npc: boolean; feet: [number, number] | null; /** It is being heard: without subtitles there is no need to write it. */ voiced?: boolean }
interface UiState {
  speech: SpeechState | null;
  pointer: [number, number] | null;
  /** Times of the last right click and the last left one (without the echo of the right one). */
  rightAt: number;
  leftAt: number;
  menuOpen: boolean;
  /** Its button opened it: with a mouse, it does not go back up on moving the pointer away. */
  menuPinned: boolean;
  /** First object the bar shows (the arrows move it). */
  menuScroll: number;
  /** Object in the hand (cursor), or null. */
  held: string | null;
  /** Visible window: on a phone, the piece of room that follows Foster. */
  view: View;
  /** The last input was a touch: no cursor (there is no floating pointer). */
  touch: boolean;
  /**
   * Magnifier (phones): the finger only points, like the mouse without pressing, and shows the name of what is underneath. Without it, a tap acts and
   * leaves no name on the screen (it does not overlap what is being said).
   */
  magnifier: boolean;
  /** Scale of the texts relative to the pixels of the game: smaller on phones (more letters per line). */
  textScale: number;
  /** What a pixel of the game measures on the screen, for the pointer outside the scene; null without a mounted game. */
  pixel: [number, number] | null;
}
let state: UiState = { speech: null, pointer: null, rightAt: -Infinity, leftAt: -Infinity, menuOpen: false, menuPinned: false, menuScroll: 0, held: null, view: [0, 0, W, H], touch: false, magnifier: false, textScale: 1, pixel: null };
const listeners = new Set<() => void>();
const set = (next: Partial<UiState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const useUi = () => useSyncExternalStore(subscribe, () => state, () => state);

/** Visible window (native pixels), so that the bar, the texts and the labels stay inside it. */
export const setBassView = (view: View) => {
  if (view.some((v, i) => Math.round(v) !== Math.round(state.view[i]!))) set({ view: view.map(Math.round) as View });
};
/** Kind of the last input: touch hides the cursor, and the label of the tap goes away by itself. */
export const setBassTouch = (touch: boolean) => { if (state.touch !== touch) set({ touch }); };
export const clearBassPointer = () => set({ pointer: null, menuOpen: state.touch ? state.menuOpen : state.menuPinned });
/** The objects and the bubble belong to the game that has just started. */
export const resetBassSession = () => set({ speech: null, pointer: null, held: null, menuOpen: false, menuPinned: false, menuScroll: 0 });
/** Scale of the text (smaller on phones). */
export const setBassLayout = (textScale: number) => { if (state.textScale !== textScale) set({ textScale }); };
export const setBassPixel = (pixel: [number, number] | null) => set({ pixel });
export const useBassPixel = () => useUi().pixel;
export const setBassMagnifier = (magnifier: boolean) => set({ magnifier, pointer: null });
export const toggleBassMenu = () => set({ menuOpen: !state.menuOpen, menuPinned: !state.menuOpen, pointer: null });
/** With a finger, whatever is close counts as touched; except with the bar of objects open, which goes over the room. */
export const bassAim: TouchAim = (x, y, target) => (state.menuOpen ? null : aimAtScene(x, y, target));
/** Lets go of the object in the hand (it goes back to the bar). */
export const releaseBassItem = () => set({ held: null });
/** State of the phone buttons: magnifier, open bar and the object in the hand. */
export function useBassButtons() {
  const { magnifier, menuOpen, held } = useUi();
  const name = useInventoryStateStore((s) => s.slots.find((slot) => slot?.id === held)?.name);
  return { magnifier, menuOpen, held: held && name ? { icon: iconFor(held).icon, name } : null };
}

/** What the player has been doing, to know what help they need. */
export function useBassGestures() {
  const { leftAt, rightAt, menuOpen, held, magnifier } = useUi();
  const items = useInventoryStateStore((s) => menuItems(s.slots).length);
  return { leftAt, rightAt, menuOpen, held, magnifier, items };
}

/** Foster's point in native pixels (the engine's camera projects to 1600x1152: five per column, six per row). */
const FRAME_PROJECTION = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] });
export const playerNative = (): [number, number] => {
  const [x, y] = FRAME_PROJECTION.worldToPixel(useSceneStore.getState().playerPosition);
  return [x / 5, y / 6];
};
/** The height that is really drawn, also when the game uses the small version of the main character. */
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
 * Where to look while someone other than Foster speaks: halfway up the speaker (their feet, minus half a body). The camera goes to them if they are
 * out of view, and back to Foster at the end.
 */
export const speakerFocus = (): [number, number] | null => {
  const speech = state.speech;
  if (!speech?.npc || !speech.feet) return null;
  const speaker = useDialogStore.getState().speaker ?? "player";
  return [speech.feet[0], speech.feet[1] - speakerHeight(speaker) / 2];
};

/** Foster is saying what is being heard now: in a conversation, the camera goes back to them. */
export const fosterTalks = () => state.speech !== null && !state.speech.npc;

// ── Spoken text ───────────────────────────────────────────────────────────────────────────────────────────────
const feetWorld = new Vector3();

/**
 * Stand-in for `SpeechBubble` (prop `speechBubble`): it paints nothing in 3D. It publishes the line and, on every frame, where the speaker's feet
 * fall on the screen; the HTML layer draws it. The line comes out whole (without typing).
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
    // Logic::stdSpeak: spTime = letters + 5, with `_numLetters` starting at 2.
    duration: (said) => ([...said].length + 7) * CYCLE_MS,
    // What others say without having taken control away is background chatter: a click does not skip it, it does its own thing.
    skippable: () => { const { speaker } = useDialogStore.getState(); return !speaker || speaker === "player" || getInputLockState().inputLocked || !!getDialogueState().activeDialogueId; },
  });
  useEffect(() => { if (voiced && state.speech?.id === trigger) set({ speech: { ...state.speech, voiced: true } }); }, [voiced, trigger]);

  useFrame(() => {
    const speech = state.speech;
    if (!ref.current || !visible || speech?.id !== trigger) return;
    // The speaker's feet: the group is at the middle of their body, and the feet, 0.95 below.
    ref.current.getWorldPosition(feetWorld);
    feetWorld.y -= 0.95;
    feetWorld.project(camera);
    const x = Math.round(((feetWorld.x + 1) / 2) * W), y = Math.round(((1 - feetWorld.y) / 2) * H);
    if (speech.feet?.[0] !== x || speech.feet?.[1] !== y) set({ speech: { ...speech, feet: [x, y] } });
  });

  return <group ref={ref} />;
}

// ── Verbos ────────────────────────────────────────────────────────────────────────────────────────────────────
/** No menu: the button that was clicked chooses the verb (left looks, right uses). */
export function BassVerbs({ verbs, onSelect, onClose }: VerbMenuProps) {
  const selected = useRef(false);
  useEffect(() => {
    // Strict Mode repeats the mounting effect: a gesture must launch only one script.
    if (selected.current) return;
    selected.current = true;
    // This menu comes from the last click: if it was the right one, use. Time does not count (Foster may take a while to arrive).
    const wanted = state.rightAt > state.leftAt ? "use" : "look";
    const verb = verbs.includes(wanted) ? wanted : verbs[0];
    if (verb) onSelect(verb);
    else onClose();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Zone of the scene under the pointer (the first that contains it and is active by its flags). */
const hoverAt = (sceneId: string, [x, y]: [number, number]) => {
  const scene = useSceneStore.getState();
  const flags = useWorldStateStore.getState().flags, context = getConditionContext();
  for (const npc of scene.scene.npcs ?? []) {
    if ((!npc.verbs && !npc.dialogueId && !npc.useItem) || !evaluateCondition(npc.visibleWhen, getConditionContext())) continue;
    // The same box as the engine's click: the hotspot of the NPC (it follows its live position), with the margin of the clickable volume.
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

// ── Mouse input over the stage ────────────────────────────────────────────────────────────────────────────────
/** Handlers for the container of the stage: pointer in native pixels, and right click as "use". */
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
        // With a mouse, the bar comes down with the pointer on the top row (of what is seen) and goes back up on leaving its height. With a finger
        // there is no floating pointer: a tap opens and closes it (onPointerDownCapture). With a finger, only the magnifier points; a tap that acts
        // does not leave the name on the screen.
        if (state.touch) { set({ pointer: state.magnifier ? pointer : null }); return; }
        const top = state.view[1];
        const menuOpen = pointer[1] <= top + 1 ? true : pointer[1] >= top + MENU_HEIGHT ? state.menuPinned : state.menuOpen;
        set({ pointer, menuOpen });
      },
      // The mouse leaving the screen takes the bar up; a finger "leaves" every time it lifts, and should not.
      onPointerLeave: (e: ReactPointerEvent<HTMLElement>) => {
        if (e.pointerType !== "touch" && !state.touch) set({ pointer: null, menuOpen: state.menuPinned });
      },
      // Hotspots fire on `pointerdown` with any button; the capture gets there before the canvas: it writes the button down (BassVerbs picks "use"
      // with the right one) and keeps the clicks of the bar and those of the object in the hand.
      onPointerDownCapture: (e: ReactPointerEvent<HTMLElement>) => {
        // The canvas keeps the click to skip a phrase, but the bar cannot select or use objects while a script has control.
        if (getInputLockState().inputLocked) return;
        const right = e.button === 2;
        // The right click repeats as a left one at once: that echo does not count as a left click.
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
            // The arrows move the row of objects one by one.
            if (hit.kind === "left") set({ menuScroll: Math.max(0, state.menuScroll - 1) });
            else if (hit.kind === "right") set({ menuScroll: Math.min(maxScroll, state.menuScroll + 1) });
            else {
              const item = items[state.menuScroll + hit.slot];
              // With an object in the hand, clicking another tries to put them together; with the right one it is looked at.
              if (item && right && BASS_ITEM_LOOK[item]) { set({ menuOpen: false, menuPinned: false }); void getGameRuntime()?.runScript([act.say(BASS_ITEM_LOOK[item])]); }
              else if (item && !right && state.held && state.held !== item) { getGameRuntime()?.executeCommand({ type: "inventory:combine", itemId: state.held, withItemId: item }); set({ held: null }); }
              else if (item && !right && BASS_ITEM_USE.has(item)) { set({ menuOpen: false, menuPinned: false }); getGameRuntime()?.executeCommand({ type: "inventory:use", itemId: item }); }
              else if (item && !right) set({ held: item, menuOpen: false, menuPinned: false });
            }
            return;
          }
          // With a finger, a tap outside the bar only takes it up.
          if (state.touch) { swallow(); set({ menuOpen: false }); return; }
        }
        if (!state.held) return;
        if (right) { swallow(); set({ held: null }); return; }
        const target = hoverAt(useSceneStore.getState().sceneId, pointer);
        if (!target?.hotspotId) return; // on the floor they walk, with the object still in the hand
        swallow();
        getGameRuntime()?.executeCommand({ type: "hotspot:interact", hotspotId: target.hotspotId, verb: "useItem", itemId: state.held });
        set({ held: null });
      },
      onContextMenu: (e: ReactMouseEvent<HTMLElement>) => e.preventDefault(),
    };
  }, []);
}

// ── HTML layer ────────────────────────────────────────────────────────────────────────────────────────────────
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const pixelated = { position: "absolute", imageRendering: "pixelated", pointerEvents: "none" } as const;

function NativeImage({ id, src, x, y, w, h }: { id?: string; src: string; x: number; y: number; w: number; h: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" data-testid={id && `bass-${id}`} src={src} style={{ ...pixelated, left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H) }} />;
}

/** Spoken text, name under the cursor and cursor, in native pixels. It goes in the viewport's `overlay` prop. */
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
  // Who speaks (id of the NPC; without it, the player): their text colour and their height, to put it over their head.
  const speaker = useDialogStore((s) => s.speaker) ?? "player";
  const slots = useInventoryStateStore((s) => s.slots);
  const phrases = useMemo(() => new Map(rules.map((r) => [r.key, r.phrases[0] ?? r.key])), [rules]);
  const items = menuItems(slots);
  const names = new Map(slots.flatMap((s) => (s ? [[s.id, s.name] as const] : [])));
  const bar = menuLayout(view);
  const hit = menuOpen && pointer ? menuHit(pointer, view) : null;
  const litSlot = hit?.kind === "slot" ? hit.slot : -1;
  const litItem = litSlot >= 0 ? items[menuScroll + litSlot] : undefined;
  // In a narrow window (a phone held upright), the blocks of text break to what is seen. On phones, besides, the font is painted at `ts` of the size
  // of the game's pixels: the same letters, smaller and more per line. Widths in pixels of the font; on the screen they measure `width * ts` pixels
  // of the game.
  const speechWidth = Math.floor(Math.min(SPEECH_WIDTH, (viewW - 2) / ts));
  const pointerWidth = Math.floor(Math.min(POINTER_WIDTH, (viewW - 2) / ts));

  const speechImage = useMemo(() => {
    if (!font || !speech || (speech.voiced && !subtitles)) return null;
    const block = renderBassText(font, speech.text, speechWidth, SPEECH_COLORS[speaker] ?? font.colors.pointer, "center");
    return { src: block.canvas.toDataURL(), height: block.height };
  }, [font, speech?.id, speech?.text, speech?.voiced, subtitles, speaker, speechWidth]); // eslint-disable-line react-hooks/exhaustive-deps

  // With the bar open, the pointer over it only sees its objects.
  const overMenu = hit !== null;
  const hover = pointer && !overMenu ? hoverAt(sceneId, pointer) : undefined;
  const labelKey = overMenu ? (litItem ? names.get(litItem) : undefined) : hover?.label;
  const label = labelKey ? phrases.get(labelKey) ?? labelKey : null;
  const labelImage = useMemo(() => {
    if (!font || !label) return null;
    const block = renderBassText(font, label, pointerWidth, font.colors.pointer, "left");
    return { src: block.canvas.toDataURL(), height: block.height, textWidth: block.textWidth };
  }, [font, label, pointerWidth]);
  // In the hand, the object (with the crosshair over something it can be used on); if not, the arrow or the exit one.
  const heldIcon = held ? iconFor(held) : undefined;
  const cursor = heldIcon
    ? { src: hover?.hotspotId ? heldIcon.heldOver : heldIcon.held, hot: [5, 5] as [number, number] }
    : CURSORS[hover?.exit ?? "normal"];

  let speechPos: [number, number] | null = null;
  if (speech?.feet && speechImage) {
    // stdSpeak: centred on the sprite and inside the screen (what is seen of it); 6 pixels above their head.
    const x = Math.min(Math.max(viewX, speech.feet[0] - (speechWidth * ts) / 2), viewX + viewW - speechWidth * ts);
    const y = Math.max(viewY, speech.feet[1] - speakerHeight(speaker) - 6 - speechImage.height * ts);
    speechPos = [Math.round(x), y];
  }
  // fnPointerText: to the right of the pointer (+13, -10) or, past column 150, to its left; in a narrow window, past its middle, and always inside
  // it.
  const flipAt = viewW < W ? viewX + viewW / 2 : 150;
  const labelX = pointer && labelImage
    // The magnifier's crosshair is centred on the finger: on its left, the name keeps the same distance as on the right.
    ? Math.min(Math.max(viewX, pointer[0] < flipAt ? pointer[0] + 13 : pointer[0] - (touch ? 13 : 8) - labelImage.textWidth * ts), viewX + viewW - labelImage.textWidth * ts)
    : 0;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 5 }}>
      {menuOpen && !locked && (
        // fnStartMenu: left arrow, the cells that fit (the objects from `menuScroll` and, behind, empty cells) and right arrow, at the top of what is
        // seen.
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
      {/* When choosing what to say there is a pointer too, even if the script has control. */}
      {pointer && !touch && (!locked || choosing) && !paused && <NativeImage id="cursor" src={cursor.src} x={pointer[0] - cursor.hot[0]} y={pointer[1] - cursor.hot[1]} w={22} h={22} />}
      {/* Magnifier: the game's crosshair where the finger points. */}
      {pointer && touch && magnifier && <NativeImage id="cursor" src={CURSORS.cross.src} x={pointer[0] - CURSORS.cross.hot[0]} y={pointer[1] - CURSORS.cross.hot[1]} w={22} h={22} />}
    </div>
  );
}

// ── Dialogue chooser ──────────────────────────────────────────────────────────────────────────────────────────
/** Text of an option: the keys `t.<n>` are texts of the game (texts.json). */
const choiceText = (text: string, phrases: Map<string, string>) => phrases.get(text)
  ?? (/^t\.\d+$/.test(text) ? (texts as Record<string, string>)[text.slice(2)] ?? text : text);

/**
 * The game's dialogue chooser (Logic::fnChooser), in the `dialogueChoices` prop: the options at the top, one per 12-pixel line at full width, in grey
 * (241) over a checkerboard; the one under the pointer, in white. In a narrow window, at the top of what is seen and broken to its width.
 */
export function BassChoices({ choices, onChoose, rules = [] }: DialogueChoicesProps & { rules?: GameRuleConfig[] }) {
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); }, []);
  const { pointer, view, textScale: ts } = useUi();
  // At the top of what is seen, like the bar of objects.
  const [viewX, viewY, viewW] = view;
  // Width of the lines in pixels of the font (on the screen, `* ts`).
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
      // One under another, without a gap (with smaller text, the row measures its scaled height).
      y += row.height;
      return row;
    });
  }, [font, choices, lineWidth, ts, phrases]);
  const paused = usePauseStore((s) => s.paused), [active, setActive] = useChoiceKeys(choices, onChoose, { enabled: !paused });
  // Whatever moved last rules: the mouse, on reaching another phrase, or the keyboard.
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
