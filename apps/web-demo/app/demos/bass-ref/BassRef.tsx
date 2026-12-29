"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { NoToneMapping, type Material } from "three";
import { createGameRuntime, getDialogueState, getInputLockState, getPauseState, resetGameState, registerRule, useDialogStore, useInputLockStore, useInventoryStateStore, useWorldStateStore, useSceneStore, type GameRuntime, type GameRuleConfig } from "@pointclick-engine/engine-core";
import { useSceneAnimationStore, useNpcMotionStore } from "@pointclick-engine/engine-core/advanced";
import type { CharacterDefinition, SceneAhead } from "@pointclick-engine/engine-renderer-r3f";
import { GameViewportView, TOUCH_SCREEN, useFullscreen, useGameViewportController, useMediaQuery, usePixelStage, type DialogueChoicesProps } from "@pointclick-engine/engine-renderer-r3f";
import { BASS_CONTENT, BASS_RULES, BASS_START } from "../../../demo-content/bass-ref";
import own from "./bassRef.module.css";
import { bassAim, fosterTalks,
  BassChoices, BassOverlay, BassSpeech, BassVerbs, clearBassPointer, playerNative, playerNativeHeight, setBassLayout, setBassMagnifier, setBassTouch, setBassView,
  releaseBassItem, resetBassSession, setBassPixel, speakerFocus, toggleBassMenu, useBassButtons, useBassPointer,
} from "./bassUi";
import { MonitorScene } from "../../components/monitor/MonitorScene";
import { monitorStyle, useMonitor, useMonitorDistance } from "../../components/monitor/monitors";
import { ScreenEffect } from "../../components/screen-effect/ScreenEffect";
import { bassVoice, useStrings } from "./lang";
import { BassHelp } from "./BassHelp";
import { doneHelp } from "./helpTips";
import { BassLabel } from "./BassLabel";
import { bassAudioSettings, bassSettings, useBassPreferences } from "./bassSettings";
import { BASS_CHARACTERS, FOSTER } from "./characters";
import { WebAudioAdapter } from "../../lib/platform-web-audio";
import { WalkableFloor } from "../../components/debug/WalkableFloor";
import { useMobileInputStore } from "../../store/mobileInputStore";

const BASS_AUDIO = { defaults: { transitionSoundUrl: "/assets/demos/bass-ref/sfx/section-3-6.wav" }, items: {}, transitions: {}, settingsStore: bassAudioSettings };

// Touch joystick: only on the client (nipplejs needs `window`), and only shown with a touch pointer.
const Joystick = dynamic(() => import("../../components/Joystick"), { ssr: false });

/** Native screen: 320 columns and 192 rows of room. The 8 black ones the original has underneath are not shown. */
const NATIVE_W = 320, ROOM_ROWS = 192;
/** Phones: texts at half the pixels of the game (with the screen scaled up so much, they took too much room). */
const MOBILE_TEXT_SCALE = 0.5;
/** Big text (settings): how much it grows. */
const LARGE_TEXT = 1.5;
/** How long the hint of the magnifier lasts when it is switched on (ms). */
const HINT_MS = 2500;
/**
 * Palette colours as they are: R3F applies ACES tone mapping by default, which raises contrast and saturation. Without it, each pixel comes out with
 * the exact colour of the VGA palette. It compiles again the materials that already exist.
 */
function FlatColors() {
  const { gl, scene } = useThree();
  useEffect(() => {
    // Three.js sets its renderer up imperatively, outside React state.
    // eslint-disable-next-line react-hooks/immutability
    gl.toneMapping = NoToneMapping;
    scene.traverse((object) => {
      const material = (object as { material?: Material | Material[] }).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) m.needsUpdate = true;
    });
  }, [gl, scene]);
  return null;
}

interface ViewportProps { layer?: ReactNode; runtime: GameRuntime; port: WebAudioAdapter; start: string; rules: GameRuleConfig[]; characters: Record<string, CharacterDefinition>; playerCharacters?: Record<string, CharacterDefinition>; playerVariants?: Record<string, readonly CharacterDefinition[]>; sceneAhead?: (sceneId: string) => SceneAhead }

/** Diagnosis of the route, without painting React again at each step or changing the picture of the game. */
function PlayerStatus({ runtime }: { runtime: GameRuntime }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scripts under way by queue, and pending animations: what holds an input lock.
    const scripts = new Map<number, string>();
    const events: string[] = [];
    const record = (e: { type: string }) => { events.push(JSON.stringify(e).slice(0, 140)); events.splice(0, events.length - 20); update(); };
    const update = () => {
      const state = useSceneStore.getState();
      ref.current?.setAttribute("data-player", playerNative().join(","));
      ref.current?.setAttribute("data-walking", String(Boolean(state.playerWalkingState?.isActive)));
      ref.current?.setAttribute("data-height", String(playerNativeHeight()));
      ref.current?.setAttribute("data-npcs", JSON.stringify(state.npcPositions));
      ref.current?.setAttribute("data-npc-motion", JSON.stringify(useNpcMotionStore.getState().actors));
      ref.current?.setAttribute("data-flags", JSON.stringify(useWorldStateStore.getState().flags));
      ref.current?.setAttribute("data-scripts", JSON.stringify([...scripts.values()]));
      ref.current?.setAttribute("data-events", JSON.stringify(events));
      ref.current?.setAttribute("data-requests", JSON.stringify(useSceneAnimationStore.getState().requests));
      ref.current?.setAttribute("data-inventory", JSON.stringify(useInventoryStateStore.getState().slots.flatMap((slot) => slot ? [slot.id] : [])));
    };
    update();
    const offs = [useSceneStore.subscribe(update), useWorldStateStore.subscribe(update), useInventoryStateStore.subscribe(update), useSceneAnimationStore.subscribe(update), useNpcMotionStore.subscribe(update),
      runtime.on("script:started", (e) => { scripts.set(e.id, e.lane ?? ""); update(); }),
      runtime.on("script:finished", (e) => { scripts.delete(e.id); update(); }),
      ...(["hotspot:interacted", "input:lockChanged", "dialogue:started", "dialogue:ended", "player:walkStarted", "player:walkCompleted", "player:walkAborted", "scene:changed"] as const).map((type) => runtime.on(type, record))];
    return () => offs.forEach((off) => off());
  }, [runtime]);
  return <div hidden ref={ref} data-testid="bass-player" />;
}

function Viewport({ layer, runtime, port, start, rules, characters, playerCharacters, playerVariants, sceneAhead }: ViewportProps) {
  const Choices = useCallback((props: DialogueChoicesProps) => <BassChoices {...props} rules={rules} />, [rules]);
  const controller = useGameViewportController({ runtime, initialSceneId: start, holdFrame: true, audio: { ...BASS_AUDIO, port } });
  const locked = useInputLockStore((s) => s.inputLocked);
  const speechKey = useDialogStore((s) => s.key);
  const animating = useSceneAnimationStore((s) => Object.values(s.requests).some((r) => !r.done));
  const npcWalks = useSceneAnimationStore((s) => Object.entries(s.walks).filter(([, walk]) => !walk.done).map(([id]) => id).join(","));
  return (
    // The canvas is painted at exactly 1600x1152, and the window scales it whole.
    <GameViewportView controller={controller} layout="container" curtainColor="#000" dpr={1} voice={bassVoice()} character={playerCharacters?.[controller.sceneId] ?? FOSTER} characters={characters} playerVariants={playerVariants} sceneAhead={sceneAhead} canvasChildren={<><FlatColors /><WalkableFloor /></>}
      spriteRuntimeProps={{ getMobileInput: useMobileInputStore.getState }}
      speechBubble={BassSpeech} verbMenu={BassVerbs} dialogueChoices={Choices} overlay={<>
        <div hidden data-testid="bass-status" data-scene={controller.sceneId} data-speech={controller.speechVisible ? "on" : "off"}
          data-locked={locked} data-animating={animating} data-character={playerCharacters?.[controller.sceneId]?.id ?? FOSTER.id}
          data-speech-key={speechKey} data-speaker={controller.speechSpeaker} data-npc-walks={npcWalks} />
        <PlayerStatus runtime={runtime} />
        <BassOverlay rules={rules} />
        {layer}
      </>} />
  );
}

/** `matchMedia` as state (false on the server). */

/** Button of the kit: a plate with its symbol, amber when active; on the desktop bar, with `text` too. */
function KitButton({ icon, label, text, pressed, onClick, minor }: { /** For occasional use: smaller on phones. */ minor?: boolean; icon?: string; label: string; text: string; pressed?: boolean; onClick: () => void }) {
  return (
    // It does not keep the focus of the mouse: the space bar or Enter must not press it again while playing.
    <button type="button" className={own.kitButton} data-minor={minor || undefined} aria-label={label} title={label} aria-pressed={pressed} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {icon && <img alt="" src={`/assets/demos/bass/ui/glyph-${icon}.webp`} />}
      <span data-always={icon ? undefined : true}>{text}</span>
    </button>
  );
}

/** Content of a game mounted on the BASS interface (scenes, objects and rules, as in `createGameRuntime`). */
export interface BassGameProps {
  content: Omit<Parameters<typeof createGameRuntime>[0], "rules">;
  rules: GameRuleConfig[];
  start: string;
  characters?: Record<string, CharacterDefinition>;
  /** Version of the main character in each room (BASS switches between a big and a small Foster). */
  playerCharacters?: Record<string, CharacterDefinition>;
  /** All those they may use in each room, to change from one to another without a flicker. */
  playerVariants?: Record<string, readonly CharacterDefinition[]>;
  /** Rooms and sounds that the game's routines launch from each room, to have them ready. */
  sceneAhead?: (sceneId: string) => SceneAhead;
  title: string;
  blurb: string;
  /** Gets the runtime of the session (to listen to its events); returns the clean-up, if needed. */
  onRuntime?: (runtime: GameRuntime) => void | (() => void);
  /** A layer of its own over the game (a terminal, a map), in the same frame. */
  layer?: ReactNode;
  /** It starts by loading the game saved in `content.storage` instead of the first room. */
  resume?: boolean;
  /** Opens the menu of the game: it adds its button and removes the header of the page (title and links are in that menu). */
  onMenu?: () => void;
  /** Something takes the whole screen (a terminal, a card): it is shown uncut and the camera follows nobody. */
  wholeView?: boolean;
  /** Element that goes full screen, if the game lives inside another that has to be seen too (its menus). */
  fullscreenRef?: RefObject<HTMLElement | null>;
}

/** Reference of Anchor and Travelco. */
export default function BassRef() {
  return (
    <BassGame content={BASS_CONTENT} rules={BASS_RULES} start={BASS_START} characters={BASS_CHARACTERS}
      title="Referencia · Beneath a Steel Sky"
      blurb="Salas, Foster e interfaz del freeware original (© Revolution Software, redistribuible según su licencia). Clic izquierdo mira, derecho usa; el inventario, arriba." />
  );
}

/** Moving the view by hand no longer needs explaining. */
const moved = () => doneHelp("move");

/**
 * A game with the BASS interface: a pixel art stage, a camera that follows Foster on phones, touches as mouse buttons, a bar of objects, a magnifier,
 * mute and full screen.
 */
export function BassGame({ content, rules, start, characters = BASS_CHARACTERS, playerCharacters, playerVariants, sceneAhead, title, blurb, onRuntime, resume = false, layer, onMenu, wholeView = false, fullscreenRef }: BassGameProps) {
  const [session, setSession] = useState<{ runtime: GameRuntime; port: WebAudioAdapter } | null>(null);
  const pointer = useBassPointer(), sceneId = useSceneStore((s) => s.sceneId);
  // Mute: next to the objects on phones, and in the header with a mouse.
  const t = useStrings();
  const { largeText, bareView, fillView, frame, distance, screen, tint, strength, moving, volumes: { masterMuted: muted } } = useBassPreferences();
  const toggleMuted = () => bassAudioSettings.setMasterMuted(!muted);
  // On a phone, the game takes the whole screen (width and height) and the view follows Foster; with a mouse, the whole room or, if chosen, the same
  // as on phones.
  const mobile = useMediaQuery(TOUCH_SCREEN);
  const cover = mobile || fillView;
  const pageRef = useRef<HTMLElement>(null);
  // The whole page: the game and its controls.
  const { can: canFullscreen, on: fullscreen, toggle: toggleFullscreen } = useFullscreen(fullscreenRef ?? pageRef);
  // Touch: tap = left click (look); long press or two fingers = right click (use); drag = move the view. Magnifier: with it on, each tap (or the
  // finger as it moves) only points, and shows the name of what is underneath.
  const { magnifier, menuOpen, held } = useBassButtons();
  const seen = useRef(""), wholeRef = useRef(wholeView);
  // The room measures 1600x1152 and is scaled evenly: whole on a desktop, or filling the space. It follows Foster or, while someone speaks, the
  // speaker; dragging and pinching move the view, and a few seconds later it goes back.
  const { fitRef, windowRef, roomRef: screenRef, camera, pixel: pxPerNative, press } = usePixelStage({
    grid: [NATIVE_W, ROOM_ROWS], pixel: [5, 6], zoom: cover ? 1 : 0, wheel: fillView && !mobile && !wholeView,
    touch: { enabled: cover, pinch: mobile, mouse: !mobile, hover: mobile && magnifier, aim: bassAim }, onMove: moved,
    follow: () => {
      // While the new room loads, the previous one is seen, still: the camera waits for it where it was.
      const waiting = seen.current && screenRef.current?.querySelector<HTMLElement>("[data-curtain]")?.style.opacity === "1";
      const { sceneId } = useSceneStore.getState(), speaker = speakerFocus(), jump = sceneId !== seen.current;
      if (waiting || (wholeRef.current && !jump)) return undefined;
      seen.current = sceneId;
      const conversation = getDialogueState().activeDialogueId !== null ? "waiting" as const : getInputLockState().inputLocked;
      return { target: playerNative(), jump, speaker: speaker ?? (conversation && fosterTalks() ? playerNative() : null), conversation };
    },
    onView: (view) => setBassView([view.x, view.y, view.columns, view.rows]),
  });
  // With something full screen (a terminal) it zooms out until all of it is seen, and goes back to the zoom there was on closing it.
  useEffect(() => {
    wholeRef.current = wholeView;
    if (!wholeView) return;
    const before = camera.zoom;
    camera.setZoom(0);
    return () => camera.setZoom(before);
  }, [wholeView, camera]);
  const phrases = useMemo(() => new Map(rules.map((rule) => [rule.key, rule.phrases[0] ?? rule.key])), [rules]);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);
  // On phones, smaller text.
  useEffect(() => {
    setBassLayout((mobile ? MOBILE_TEXT_SCALE : 1) * (largeText ? LARGE_TEXT : 1));
  }, [mobile, largeText]);

  useEffect(() => { if (pxPerNative[0] > 0) setBassPixel(pxPerNative); }, [pxPerNative]);
  useEffect(() => () => setBassPixel(null), []);

  // Desktop: H hides and shows everything of ours (frame, bar and notices). The game and its original interface stay the same.
  const toggleBareView = useCallback(() => bassSettings.set({ bareView: !bareView }), [bareView]);
  useEffect(() => {
    if (mobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "h" || e.repeat || e.ctrlKey || e.altKey || e.metaKey || getPauseState().paused) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      toggleBareView();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobile, toggleBareView]);
  // The frame is for the whole room; filling the window, the controls float over the game.
  const framed = !mobile && !bareView && !fillView;
  // An old monitor, instead of our frame. Only in the adventure: the reference has a header on top.
  const chosen = useMonitor(frame), monitor = framed && onMenu ? chosen : null;
  useMonitorDistance(pageRef, monitor, distance, (next) => bassSettings.set({ distance: next }));

  // Touch or mouse: no cursor with a finger, and the label of the tap goes away after a while.
  useEffect(() => {
    let timer = 0;
    const onDown = (e: PointerEvent) => {
      if (!e.isTrusted) return;
      setBassTouch(e.pointerType === "touch");
      window.clearTimeout(timer);
    };
    const onUp = (e: PointerEvent) => {
      // With the magnifier, the name stays a little longer, to be read.
      if (e.isTrusted && e.pointerType === "touch") timer = window.setTimeout(clearBassPointer, 2500);
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    return () => { window.clearTimeout(timer); window.removeEventListener("pointerdown", onDown, true); window.removeEventListener("pointerup", onUp, true); };
  }, []);

  useEffect(() => {
    resetGameState();
    resetBassSession();
    useDialogStore.getState().dismiss();
    const created = createGameRuntime({ ...content, rules });
    const cleanup = onRuntime?.(created);
    // A new session starts in its first room, after the end or on changing demo too.
    created.executeCommand(resume ? { type: "game:load" } : { type: "scene:set", sceneId: start });
    // Audio of this session: on leaving the demo, music, effects and pending requests stop.
    const port = new WebAudioAdapter();
    let active = true;
    queueMicrotask(() => { if (active) setSession({ runtime: created, port }); });
    return () => { active = false; if (typeof cleanup === "function") cleanup(); created.dispose(); port.dispose(); resetGameState(); };
    // The content is set on mounting: changing it is mounting another game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Another language halfway through a game: the same keys, other phrases.
  useEffect(() => { if (session) for (const rule of rules) registerRule(rule); }, [rules, session]);

  // Objects (the bar of the game), magnifier, sound and menu. With a mouse there is no need for a magnifier: the pointer already shows the names.
  const controls = (<>
    <KitButton icon="inventory" label={t.items} text={t.items} pressed={menuOpen} onClick={toggleBassMenu} />
    {mobile && <KitButton icon="explore" label={t.exploreLabel} text={t.explore} pressed={magnifier} onClick={() => { setBassMagnifier(!magnifier); setHint(!magnifier); }} />}
    <KitButton icon={muted ? "sound-off" : "sound-on"} label={muted ? t.soundOn : t.soundOff} text={t.sound} minor onClick={toggleMuted} />
    {onMenu && <KitButton icon="pause" label={t.pause} text={t.pause} minor onClick={onMenu} />}
  </>);
  const fullscreenButton = canFullscreen && <KitButton icon="fullscreen" label={fullscreen ? t.exitFullscreen : t.fullscreen} text={t.fullscreen} minor onClick={() => void toggleFullscreen()} />;
  const desktopButtons = (<>
    <KitButton label={fillView ? t.seeWhole : t.fillLabel} text={fillView ? t.wholeRoom : t.fill} onClick={() => bassSettings.set({ fillView: !fillView })} />
    <KitButton label={t.hideLabel} text={t.hide} onClick={toggleBareView} />
  </>);
  const heldChip = held && (
    <div className={own.held}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" src={held.icon} />
      <BassLabel text={phrases.get(held.name) ?? held.name} maxWidth={90} />
      <button type="button" aria-label={t.drop} onClick={releaseBassItem} />
    </div>
  );

  return (
    <main ref={pageRef} className={own.page} data-mobile={mobile || undefined} data-framed={(framed && !monitor) || undefined} data-monitor={monitor ? "" : undefined} style={monitor ? monitorStyle(monitor, { distance }) : undefined}>
      {monitor && <MonitorScene monitor={monitor} />}
      {!mobile && !bareView && !onMenu && (
        <header className={own.bar}>
          <a href="/demos">← Demos</a>
          <h1>{title}</h1>
          <p>{blurb}</p>
        </header>
      )}
      <div className={own.body}>
        <div ref={fitRef} className={own.fit}>
          {/* The window measures what the game does; frame and bar grow outwards from it, without covering anything. */}
          <div ref={windowRef} className={own.window}>
          {framed && !monitor && (
            <div className={own.chrome} data-testid="bass-chrome">
              <p className={own.chromeTitle}>Beneath a Steel Sky</p>
              <div className={own.dock} role="toolbar" aria-label={t.controls}>
                {controls}
                {fullscreenButton}
                {desktopButtons}
                {heldChip}
              </div>
            </div>
          )}
          <div className={own.frame}>
            <div ref={screenRef} className={own.screen} data-game-cursor {...pointer}>
              <section className={own.stage} data-testid="bass-ref">
                {session && <Viewport layer={layer} runtime={session.runtime} port={session.port} start={start} rules={rules} characters={characters} playerCharacters={playerCharacters} playerVariants={playerVariants} sceneAhead={sceneAhead} />}
              </section>
            </div>
          </div>
          <ScreenEffect choice={{ screen, tint, strength, moving }} pulse={sceneId} />
          </div>
        </div>
        {(fillView || monitor) && !mobile && !bareView && <div className={own.floating} role="toolbar" aria-label={t.controls} data-testid="bass-floating">{controls}{fullscreenButton}{desktopButtons}{heldChip}</div>}
        {mobile && <BassHelp top={menuOpen ? Math.round(26 * pxPerNative[1]) : 0} />}
        {mobile && hint && magnifier && <p className={own.hint} role="status"><BassLabel text={t.tapNames} /></p>}
        {/*
         * Phones, at the bottom left (the joystick goes on the right): objects and magnifier, the most used, within reach of the thumb; pause, sound
         * and full screen, above and smaller.
         */}
        {mobile && <div className={own.corner}>{heldChip}<div className={own.thumbButtons}>{controls}{fullscreenButton}</div></div>}
      </div>
      {press && (
        // Long press: the ring completes when it becomes "use".
        <div className={own.press} style={{ left: press.x, top: press.y, animationDuration: `${press.longPressMs}ms` }} />
      )}
      <div className={own.joystick}><Joystick floating={false} centered /></div>
    </main>
  );
}
