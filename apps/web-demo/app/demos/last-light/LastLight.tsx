"use client";
// "The Last Light": title, game and end. The canvas is 320 x 180, a pixel of the game for each of its own, and it grows whole on the screen; the letters go over it, in HTML.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Jacquard_24, Jersey_15 } from "next/font/google";
import { act, createGameRuntime, getGameRuntime, getI18nStore, getSceneState, registerDictionaries, getWorldState, resetGameState, useSpeechStore, useDialogueStore, useInputLockStore, useInventoryStateStore, useSceneStore, useWorldStateStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { getSceneAnimationState, textsWithWork, toRuntimeScene, withWork } from "@pointclick-engine/engine-core/advanced";
import { createSpeechAnchor, editorAsked, keepSpeechInSight, placeSpeech, useGameWork, useStudioFromUrl } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { clickScene, GameViewportView, loadImagePacks, moveStick, registerSpeechSkip, TOUCH_SCREEN, useChoiceKeys, useFullscreen, useGameSettings, useGameViewportController, useMediaQuery, usePixelStage, usePointedHotspot, useSpokenLine, useVisibleHotspots, type DialogueChoicesProps, type SpeechBubbleProps } from "@pointclick-engine/engine-renderer-r3f";
import { AT_THE_GLASS, CLOSE_UPS, END, FRAME, hintOf, LANTERN_ROOM, LAST_LIGHT, LOOKOUT, ROOMS, SIGNAL, SOUND, START, VOICES, type Sound } from "../../../demo-content/last-light";
import { MOMENTS } from "../../../demo-content/last-light/moments";
import { POSES, poseOf, ROBOT, ROOT } from "../../../demo-content/last-light/robot";
import { DICTIONARIES, LANGS, textOf, type Lang, type TextKey } from "../../../demo-content/last-light/texts";
import { DebugMenu } from "../../components/debug/DebugMenu";
import { DebugPicture, PictureFilter } from "../../components/debug/DebugPicture";
import { WalkableFloor } from "../../components/debug/WalkableFloor";
import { GameButton, GameCursor, PhoneControls, PointerLabel } from "../../components/game-menu/GameMenu";
import { MonitorScene } from "../../components/monitor/MonitorScene";
import { monitorStyle, PANORAMIC, SIMPLE, useMonitor, useMonitorDistance } from "../../components/monitor/monitors";
import { ScreenEffect } from "../../components/screen-effect/ScreenEffect";
import { PICTURE, readPresentation, settings, type Presentation } from "./presentation";
import { LastLightPanel, MENU_WORDS, TitleMenu, type MenuPanelId } from "./TitleMenu";
import { Beam } from "./Beam";
import { LookoutLight } from "./LookoutLight";
import { Moonlight } from "./Moonlight";
import { corner, feet, look, onScreen } from "./screen";
import { createSpeakers, type Speakers } from "./sound";
import { giveCue, useCue } from "./speechCue";
import own from "./lastLight.module.css";

const lettering = Jersey_15({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-last-light" });
/** For the name of the game and its end. */
const blackletter = Jacquard_24({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-last-light-title" });
/** How much of the room is seen up close, on a phone held upright: all of the thing. The letters over the room, which grow with it, and how big they are on a phone (CSS px). */
const UPRIGHT_CLOSE_UP = 0.45, LETTERS = 40, PHONE_LETTERS = 27;
/** How long it takes to get dark at the end. And, on touch screens, one verb: holding is a tap too, and two fingers are for the camera. */
const NIGHT_MS = 1700, /** From how far the monitor is shown. */ SHOWN = 0.45, TOUCH = { longPressMs: 60000, twoFingerSecondary: false };
/** CSS pixels of the room for each pixel of the game, before it is fitted to the screen. */
const CELL = 4, [COLUMNS, ROWS] = FRAME, HEAD = 50, SPAWN: Record<string, [number, number]> = { "engine-room": [60, 154], "lantern-room": [112, 156] };
const WORDS = {
  es: { title: "La última luz", play: "Empezar", again: "Volver a jugar", end: "Fin", mute: "Silenciar", sound: "Con sonido", names: "Ver qué se puede tocar", full: "Pantalla completa", window: "Salir de pantalla completa", back: "Demos", other: "English",
    credits: "Robot: Tomás Laulhé y Don McCurdy (CC0). Barco: «Stylized Pirate Ship», de Maksim Batyrev (CC BY 4.0). Faro del final: «lighthouse on a sea rock», de Nikseno (CC BY 4.0). Rocas: «beach rock collection 1», de That's Cool Jack, y «Sea stacks in Altanwinny Bay», de Graham Andrews (CC BY 4.0). Radio: «Radio with Microphone», de Dybo (CC BY 4.0). Objetos: Poly Haven (CC0). Fondos generados con IA (Codex), CC0. Sprites del juego renderizados en", lab: "nuestro laboratorio", hint: "Toca o haz clic para andar y usar las cosas." },
  en: { title: "The Last Light", play: "Start", again: "Play again", end: "The End", mute: "Mute", sound: "Unmute", names: "Show what can be touched", full: "Full screen", window: "Leave full screen", back: "Demos", other: "Español",
    credits: "Robot: Tomás Laulhé and Don McCurdy (CC0). Ship: “Stylized Pirate Ship” by Maksim Batyrev (CC BY 4.0). Lighthouse of the ending: “lighthouse on a sea rock” by Nikseno (CC BY 4.0). Rocks: “beach rock collection 1” by That's Cool Jack, and “Sea stacks in Altanwinny Bay” by Graham Andrews (CC BY 4.0). Radio: “Radio with Microphone” by Dybo (CC BY 4.0). Props: Poly Haven (CC0). Backgrounds generated with AI (Codex), CC0. Game sprites rendered in", lab: "our lab", hint: "Tap or click to walk and to use things." },
} as const;


/** How far down and up a line may go, in CSS px of the window: what is pressed over the picture (what he carries, the bar, the thumbs, the answers) leaves less room. Not so the buttons of the things of the room, for whoever plays with the keyboard: they are not seen. */
function clearOf(text: DOMRect, page: HTMLElement, top: number, bottom: number): [number, number] {
  for (const thing of page.querySelectorAll("button, nav a, .pce-controls-stick")) {
    if (thing.closest("[data-hotspot-buttons]")) continue;
    const box = thing.getBoundingClientRect();
    if (!box.width || box.right < text.left || box.left > text.right) continue;
    if ((box.top + box.bottom) / 2 < (top + bottom) / 2) top = Math.max(top, box.bottom); else bottom = Math.min(bottom, box.top);
  }
  return [top, bottom];
}

/** The line is drawn in HTML (`Speech`); the engine only needs to know when it is over. */
function Line(props: SpeechBubbleProps) {
  const out = useCue() === props.text.trim(), waiting = props.visible && !out;
  // While the camera is on its way, a click is not for the line, that nobody has read yet, nor for the room.
  useEffect(() => (waiting ? registerSpeechSkip(() => true) : undefined), [waiting]);
  useSpokenLine({ ...props, visible: props.visible && out }, { duration: (text) => 1100 + text.length * 58 });
  return null;
}

/** Only with `?editor`: nobody who plays downloads it. */
/** What is carried may have been made in the editor. */
const itemOf = (id: string) => getGameRuntime()?.getItems()[id], itemName = (id: string) => itemOf(id)?.name ?? `name.${id}`, itemPicture = (id: string) => (LAST_LIGHT.items!.some((one) => one.id === id) ? `${ROOT}/${id}-item.png` : itemOf(id)?.spriteUrl);
const bringStudio = () => import("@pointclick-engine/engine-studio");

function Viewport({ runtime, still, first }: { runtime: GameRuntime; still: boolean; first: string }) {
  const controller = useGameViewportController({ runtime, initialSceneId: first }), flags = useWorldStateStore((s) => s.flags), pose = flags["robot.pose"], locked = useInputLockStore((s) => s.inputLocked), walking = useSceneStore((s) => Boolean(s.playerWalkingState?.isActive)), at = useSceneStore((s) => s.playerPosition[0].toFixed(2));
  return <GameViewportView controller={controller} layout="container" accessible dpr={1 / CELL} curtainColor="#050b14" character={poseOf(pose)} playerVariants={VARIANTS} speechBubble={Line} dialogueChoices={Choices} studio={useStudioFromUrl(bringStudio)} canvasChildren={<><Moonlight /><Beam still={still} /><LookoutLight still={still} /><WalkableFloor /></>}
    overlay={<div hidden data-testid="last-light-status" data-scene={controller.sceneId} data-speech={controller.speechVisible ? "on" : "off"} data-locked={locked} data-walking={walking} data-at={at} data-flags={JSON.stringify(flags)} />} />;
}
/** What was done in `?editor` and saved goes over the content. While developing, the editor puts it itself, to go on with it. */
const WORK = "/assets/studio/last-light/game.json", PROJECT = process.env.NODE_ENV === "development" ? "/api/studio/last-light" : undefined;
const noChange = () => () => undefined, isEdited = () => editorAsked(window.location.search), workUrl = () => (PROJECT && editorAsked(window.location.search) ? null : WORK);
/** The texts are given to the engine once, however many times it is played. */
let known = false;
/** Lying down: he speaks from lower. */
const ASLEEP = new Set(["asleep", "shaking"]);
const ANSWERS = "last-light-answers";
const VARIANTS = Object.fromEntries(LAST_LIGHT.scenes!.map(({ id }) => [id, [ROBOT, ...Object.values(POSES)]]));

function Choices({ choices, onChoose }: DialogueChoicesProps) {
  const [active, point] = useChoiceKeys(choices, onChoose);
  // Outside the room, which on a phone is wider than the screen.
  const place = document.getElementById(ANSWERS);
  return choices.length && place ? createPortal(<div className={own.choices} role="listbox" aria-label="…">{choices.map(({ index, text }, i) => <button key={index} type="button" role="option" aria-selected={i === active} onPointerEnter={() => point(i)} onClick={() => onChoose(index)}>{text}</button>)}</div>, place) : null;
}


export default function LastLight() {
  /** With `?debug`, the point of the story it begins at. */
  const from = useRef<string | null>(null), pendingGo = useRef<[string, [number, number]?, boolean?] | null>(null), [first, setFirst] = useState(START);
  const [session, setSession] = useState(0), [over, setOver] = useState(false), /** The black that goes from the last room to the title. */ [night, setNight] = useState<"falling" | "lifting" | null>(null), [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const { language: lang, names, presentation, volumes: { masterMuted: muted } } = useGameSettings(settings), t = WORDS[lang];
  const [panel, setPanel] = useState<MenuPanelId | null>(null), /** How many times a game has begun: each one switches the old screen on. */ [begun, setBegun] = useState(0);
  /** While it is edited, the room is seen whole, without a screen around it. */
  const editing = useSyncExternalStore(noChange, isEdited, () => false), monitor = useMonitor(editing ? SIMPLE : presentation.frame), work = useGameWork(useSyncExternalStore(noChange, workUrl, () => null));
  const page = useRef<HTMLElement>(null), speakers = useRef<Speakers | null>(null), screen = useFullscreen(page), still = useMediaQuery("(prefers-reduced-motion: reduce)");
  useEffect(() => () => { speakers.current?.close(); speakers.current = null; }, []);
  useEffect(() => { document.documentElement.lang = lang; if (runtime) getI18nStore().setLocale(lang); }, [lang, runtime]);

  // The build makes the packs; in development the frames are requested one by one, to see the changes.
  useEffect(() => { if (process.env.NODE_ENV === "production") void loadImagePacks("/assets/packs/last-light/index.json"); }, []);
  const language = useRef(lang); useEffect(() => { language.current = lang; }, [lang]);
  useEffect(() => {
    if (!session || work === undefined) return;
    const content = withWork(LAST_LIGHT, work); resetGameState(); useSpeechStore.getState().dismiss();
    const moment = MOMENTS.find(({ id }) => id === from.current), room = moment?.room ?? START;
    const created = createGameRuntime(content), offs = [
      created.on("custom", (event) => { if (event.name === SOUND) speakers.current?.play(event.payload as Sound); else if (event.name === END) setNight("falling"); }),
      created.on("scene:changed", () => speakers.current?.place(getSceneState().sceneId)),
    ];
    if (new URLSearchParams(location.search).has("test")) Object.assign(window, { lastLight: created, lastLightCorner: corner, lastLightOnScreen: onScreen, lastLightFeet: feet, lastLightRooms: ROOMS });
    if (!known) { registerDictionaries(textsWithWork(DICTIONARIES, work)); known = true; }
    getI18nStore().setAvailableLocales([...LANGS]);
    getI18nStore().setLocale(language.current);
    // The viewport only looks for the first room if there is none: after an earlier game, the last one is still there.
    if (getSceneState().sceneId) getSceneState().setScene(room, toRuntimeScene(content.scenes!.find(({ id }) => id === room)!));
    // What has happened, before anybody enters the room: its first visit is over.
    if (moment) { for (const [flag, value] of Object.entries(moment.flags)) getWorldState().setFlag(flag, value); void created.runScript([act.setFlag("robot.pose", moment.flags["robot.pose"] ?? "standing"), ...moment.items.map((id) => act.giveItem(id))], { lane: "debug" }); if (moment.at) pendingGo.current = [room, moment.at, true]; }
    let active = true; queueMicrotask(() => { if (active) { setFirst(room); setRuntime(created); } });
    return () => { active = false; offs.forEach((off) => off()); created.dispose(); setRuntime(null); resetGameState(); };
  }, [session, work]);

  const begin = useCallback((moment: string) => { from.current = moment; setOver(false); setRuntime(null); setSession((n) => n + 1); }, []);
  // To debug there is no title and no first scene; the sound waits for the first click, as browsers want.
  useEffect(() => {
    const query = new URLSearchParams(location.search), asked = query.get("debug") ?? query.get("editor"); if (asked === null) return; queueMicrotask(() => begin(MOMENTS.some(({ id }) => id === asked) ? asked : MOMENTS[0]!.id));
    const listen = () => { speakers.current ??= createSpeakers(settings.volumes.getState().masterMuted); speakers.current.place(getSceneState().sceneId || START); }; window.addEventListener("pointerdown", listen, { once: true }); return () => window.removeEventListener("pointerdown", listen);
  }, [begin]);
  const start = () => { setBegun((n) => n + 1); setPanel(null); from.current = null; speakers.current ??= createSpeakers(muted); speakers.current.motor(false); speakers.current.place(START); setOver(false); setRuntime(null); setSession((n) => n + 1); };
  const mute = () => settings.volumes.setMasterMuted(!muted);
  useEffect(() => speakers.current?.mute(muted), [muted]);
  const chooseLanguage = (language: Lang) => settings.set({ language });
  const speak = () => chooseLanguage(lang === "es" ? "en" : "es");
  const showNames = (on: boolean) => settings.set({ names: on });
  const present = (part: Partial<Presentation>) => settings.set({ presentation: readPresentation({ ...settings.get().presentation, ...part }) });
  const openPanel = (next: MenuPanelId) => { runtime?.pause(); setPanel(next); };
  const leave = () => { setPanel(null); setOver(false); setSession(0); speakers.current?.close(); speakers.current = null; };
  const stepTo = useMonitorDistance(page, monitor, presentation.view, (view) => present({ view }), { nearest: PANORAMIC, cover: true, free: "[role=dialog]" });
  const closePanel = () => { setPanel(null); runtime?.resume(); };
  useEffect(() => {
    if (!runtime || panel || over) return;
    const key = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.repeat) { event.preventDefault(); runtime.pause(); setPanel("options"); } };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [runtime, panel, over]);

  useEffect(() => { if (!night) return; const timer = setTimeout(() => { if (night === "falling") { setOver(true); setNight("lifting"); speakers.current?.motor(false); /* She says goodbye from afar. */ setTimeout(() => speakers.current?.play("horn"), 3200); } else setNight(null); }, night === "falling" ? NIGHT_MS : NIGHT_MS * 0.7); return () => clearTimeout(timer); }, [night]);

  // Once, when the first scene is over: the monitor is shown, and how to get to it. Whoever turns the wheel has understood.
  const awake = useWorldStateStore((s) => Boolean(s.flags.awake)), [lesson, setLesson] = useState(false), framed = monitor !== null;
  useEffect(() => {
    if (!awake || !session || from.current !== null || !framed || settings.get().shown) return;
    settings.set({ shown: true }); const timers = [setTimeout(() => { setLesson(true); if (!still) stepTo(SHOWN); }, 500)], stop = () => timers.forEach(clearTimeout), understood = () => { stop(); setLesson(false); };
    if (!still) timers.push(setTimeout(() => stepTo(PANORAMIC), 4600)); timers.push(setTimeout(() => setLesson(false), 7400)); window.addEventListener("wheel", understood, { once: true, passive: true });
    return () => { stop(); window.removeEventListener("wheel", understood); };
  }, [awake, session, framed, still, stepTo]);

  // ── The room on the screen ──
  const said = useSpeechStore(), asked = useDialogueStore(), waiting = asked.choices.length > 0 && Boolean(asked.lineKey);
  // What has been asked stays in sight until it is answered.
  const line = said.visible || waiting, text = said.visible ? said.text : waiting ? textOf(asked.lineKey as TextKey, lang) : "", speaker = said.visible ? said.speaker : asked.speaker;
  const sceneId = useSceneStore((s) => s.sceneId), flags = useWorldStateStore((s) => s.flags), bag = useInventoryStateStore((s) => s.slots);
  const [anchor] = useState(() => createSpeechAnchor()), [origin, setOrigin] = useState<[number, number]>([0, 0]), lamp = useRef<HTMLElement>(null), saying = useRef<HTMLParagraphElement>(null);
  const voice = speaker ? VOICES[speaker] : undefined, closeUp = CLOSE_UPS[sceneId];
  // From close by, he is not in the picture.
  useEffect(() => { getSceneAnimationState().setPoses({ player: closeUp ? null : undefined }); }, [closeUp, runtime]);
  const playing = session > 0 && !over;
  /** Where what is said comes from: a voice, him from behind at the window, the foot of a close-up, or his head. */
  const source = (): [number, number] => {
    if (voice) return onScreen(voice); if (sceneId === LOOKOUT) return onScreen(AT_THE_GLASS.at, AT_THE_GLASS.depth); if (closeUp) return closeUp;
    const [x, y] = feet(); return [x, y - (ASLEEP.has(String(getWorldState().flags["robot.pose"])) ? 34 : HEAD)];
  };
  // On a phone the room fills the screen, upright too, and the camera goes with him.
  const upright = useMediaQuery("(max-aspect-ratio: 1/1)"), phone = useMediaQuery(TOUCH_SCREEN), locked = useInputLockStore((s) => s.inputLocked);
  const { fitRef, roomRef, roomStyle, pixel: [pixelOnScreen] } = usePixelStage({
    grid: [COLUMNS, ROWS], pixel: [CELL, CELL], /* The view from the window is not a thing to be seen whole: the camera goes along it. */ zoom: editing ? 0 : upright && closeUp && sceneId !== LOOKOUT ? UPRIGHT_CLOSE_UP : 1, wheel: !monitor && !editing, touch: TOUCH, deadZone: closeUp || phone ? 0 : undefined,
    follow: () => { const [x, y] = closeUp ? [COLUMNS / 2, ROWS / 2 + 24] : feet(); return { target: [x, y - 24], speaker: line && (voice || sceneId === LOOKOUT) ? source() : null, urgent: line, conversation: line, look: look() }; },
    onView: (now) => {
      const from = source(), said = saying.current, placed = anchor(line && text ? text : null, from, now, () => {
        // Over whoever says it, narrower near an edge; and not under what is pressed.
        const { middle, width } = placeSpeech(from[0], [Math.max(0, now.x), Math.min(COLUMNS, now.x + now.columns)]); if (!said || !roomRef.current || !page.current) return { at: [middle, from[1]], width };
        said.style.width = `${width * CELL}px`; said.style.left = `${middle * CELL}px`;
        const { top } = roomRef.current.getBoundingClientRect(), [high, low] = clearOf(said.getBoundingClientRect(), page.current, top + now.y * now.pixel[1], top + (now.y + now.rows) * now.pixel[1]);
        return { at: [middle, keepSpeechInSight(from[1], said.offsetHeight / CELL, [(high - top) / now.pixel[1], (low - top) / now.pixel[1]])], width };
      });
      // Straight to the page, in the same frame as the room: through React it would come one late, and it would shake.
      if (placed && said) { said.style.width = `${placed.width * CELL}px`; said.style.left = `${placed.at[0] * CELL}px`; said.style.bottom = `${(ROWS - placed.at[1]) * CELL}px`; said.style.visibility = placed.out ? "visible" : "hidden"; }
      giveCue(placed?.out && said ? text.trim() : null);
      // The names go with the room, and the lamp of the ship with the ship.
      if (names) { const at = corner(); setOrigin((o) => (o[0] === at[0] && o[1] === at[1] ? o : at)); }
      if (lamp.current) { const [x, y] = onScreen(SIGNAL.at, SIGNAL.depth); lamp.current.style.left = `${x * CELL}px`; lamp.current.style.top = `${y * CELL}px`; }
    },
  });
  const touchable = useVisibleHotspots(), spots = useMemo(() => {
    const { projection } = (ROOMS[sceneId] ?? ROOMS[START]!).kit;
    return touchable.map(({ id, label, position: [x, y, z], halfSize: [w, h] }) => { const [x0, y0] = projection.worldToPixel([x - w, y + h, z]), [x1, y1] = projection.worldToPixel([x + w, y - h, z]); return { id, label: label as TextKey, box: [x0, y0, x1, y1] as const }; });
  }, [sceneId, touchable]);
  const boxed = useMemo(() => spots.map((spot) => ({ ...spot, box: [spot.box[0] - origin[0], spot.box[1] - origin[1], spot.box[2] - origin[0], spot.box[3] - origin[1]] as const })), [spots, origin]);
  /** What the mouse is over: something of the room, or something he carries. */
  const under = usePointedHotspot(roomRef, playing && !panel && !locked), [taken, setTaken] = useState<string | null>(null);
  /** A thing he carries, when it is pressed: he says what it is for. */
  const hint = (id: string) => { if (!runtime || locked || line) return; void runtime.runScript([act.lockInput(true), ...(closeUp ? [] : [act.face("south")]), ...hintOf(id), act.lockInput(false)], { lane: "hint" }); };
  const carried = bag.flatMap((slot) => (slot ? [slot.id] : []));
  const named = taken && carried.includes(taken) ? textOf(itemName(taken), lang) : under && !line && !names ? textOf(under.label as TextKey, lang) : null;
  const letters = phone && pixelOnScreen > 0 ? Math.min(1, PHONE_LETTERS / (LETTERS * pixelOnScreen / CELL)) : 1;
  const blinking = Boolean(flags["ship.signals"]) && sceneId === LANTERN_ROOM;

  const debugRooms = useMemo(() => LAST_LIGHT.scenes!.map(({ id, label }) => ({ id, label: textOf(label as TextKey, lang) })), [lang]), debugItems = useMemo(() => LAST_LIGHT.items!.map(({ id, name }) => ({ id, label: textOf(name as TextKey, lang) })), [lang]);
  const debugGo = useCallback((room: string, spot?: [number, number], /** As in the paintings, not in pixels of the room. */ painted = false) => {
    const go = () => runtime?.runScript([act.setFlag("awake"), act.changeScene(room, spot ? painted ? ROOMS[room]!.at(...spot) : ROOMS[room]!.kit.standAt(...spot) : ROOMS[room]!.at(...(SPAWN[room] ?? [70, 133])))], { lane: "debug" });
    // Until the game is ready, a little later.
    if (runtime) go(); else pendingGo.current = [room, spot];
  }, [runtime]);
  useEffect(() => { const wanted = pendingGo.current; if (!runtime || !wanted) return; pendingGo.current = null; const timer = setTimeout(() => debugGo(...wanted), 300); return () => clearTimeout(timer); }, [runtime, debugGo]);

  return (
    <main ref={page} className={`${own.page} ${lettering.variable} ${blackletter.variable}`} data-playing={playing || undefined} data-monitor={monitor ? "" : undefined} data-panoramic={(monitor && presentation.view === PANORAMIC) || undefined} style={monitor ? monitorStyle(monitor, { distance: presentation.view, cover: true }) : undefined}>
      {monitor && <MonitorScene monitor={monitor} />}
      <div className={own.display}>
      <div ref={fitRef} className={own.fit}>
        <div ref={roomRef} className={own.room} style={{ ...roomStyle, "--letters": letters } as CSSProperties} data-testid="last-light" data-pointing={under && !line ? "" : undefined}>
          {runtime && <Viewport key={session} runtime={runtime} still={still} first={first} />}
          {!runtime && playing && <div className={own.poster} style={{ backgroundImage: `url(${ROOT}/pier.png), url(${ROOT}/sky.png)` }} />}
          {blinking && <i ref={lamp} className={own.signal} />}
          {names && playing && !line && boxed.map(({ id, label, box: [x0, y0, x1, y1] }) => <span key={id} className={own.name} style={{ left: (x0 + x1) / 2 * CELL, top: Math.min(ROWS - 14, (y0 + y1) / 2) * CELL }}>{textOf(label, lang)}</span>)}
          {line && text && <p ref={saying} className={own.speech} data-other={voice ? "" : undefined} key={text} style={{ visibility: "hidden" }}><span>{text}</span></p>}
        </div>
      </div>

      <div id={ANSWERS} />
      {playing && carried.length > 0 && <ul className={own.bag} aria-label={MENU_WORDS[lang].carried}>{carried.map((id) => <li key={id}><button type="button" aria-label={textOf(itemName(id), lang)} onMouseDown={(e) => e.preventDefault()} onPointerEnter={(e) => { if (e.pointerType === "mouse") setTaken(id); }} onPointerLeave={() => setTaken(null)} onClick={() => hint(id)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" src={itemPicture(id)} /></button></li>)}</ul>}
      {playing && phone && !panel && !waiting && !night && <PhoneControls label={MENU_WORDS[lang].controls} stick={closeUp ? undefined : { label: MENU_WORDS[lang].walk, onMove: moveStick, onTap: (x, y) => { clickScene(x, y); } }}>
        <GameButton icon="names" label={t.names} aria-pressed={names} onClick={() => showNames(!names)} />
        <GameButton icon="menu" label={MENU_WORDS[lang].options} onClick={() => openPanel("options")} />
        <GameButton minor icon={muted ? "muted" : "sound"} label={muted ? t.sound : t.mute} aria-pressed={muted} onClick={mute} />
        {screen.can && <GameButton minor icon={screen.on ? "window" : "full"} label={screen.on ? t.window : t.full} onClick={() => void screen.toggle()} />}
      </PhoneControls>}
      {!playing && <TitleMenu key={over ? "end" : "title"} lang={lang} texts={t} over={over} panel={panel} still={still} tall={upright} onStart={start} onPanel={openPanel} />}
      {panel && <LastLightPanel panel={panel} lang={lang} texts={t} muted={muted} names={names} presentation={presentation} fullscreen={screen.on} canFullscreen={screen.can}
        onBack={closePanel} onLeave={playing ? leave : undefined} onMute={mute} onNames={showNames} onLanguage={chooseLanguage} onPresentation={present} onFullscreen={() => void screen.toggle()} />}
      {night && <div key={night} className={own.night} data-lifting={night === "lifting" || undefined} style={{ animationDuration: `${night === "falling" ? NIGHT_MS * 0.9 : NIGHT_MS * 0.7}ms` }} />}
      <PictureFilter base={PICTURE} />
      <ScreenEffect choice={presentation} powerOn={begun} />
      </div>
      {/* In the corner of the window, not of the screen: always at hand, however far the monitor is. */}
      {playing && !phone && <nav className={own.bar}>
        <a href="/demos">← {t.back}</a>
        {playing && <button type="button" aria-pressed={names} aria-label={t.names} title={t.names} onClick={() => showNames(!names)} data-icon="names" />}
        <button type="button" aria-label={MENU_WORDS[lang].options} title={MENU_WORDS[lang].options} onClick={() => openPanel("options")} data-icon="menu" />
        <button type="button" aria-pressed={muted} aria-label={muted ? t.sound : t.mute} title={muted ? t.sound : t.mute} onClick={mute} data-icon={muted ? "muted" : "sound"} />
        <button type="button" lang={lang === "es" ? "en" : "es"} onClick={speak}>{t.other}</button>
        {screen.can && <button type="button" aria-label={screen.on ? t.window : t.full} title={screen.on ? t.window : t.full} onClick={() => void screen.toggle()} data-icon={screen.on ? "window" : "full"} />}
      </nav>}
      <PointerLabel className={own.pointed}>{named}</PointerLabel>
      <GameCursor className={own.cursor} state={named ? (taken ? "use" : under?.cursor ?? "use") : undefined} hiddenOver={(target) => target.closest("[data-page-cursor]") !== null} data-testid="last-light-cursor" />
      {lesson && playing && !panel && <p role="status" className={own.lesson}>{MENU_WORDS[lang].lesson}</p>}
      <DebugMenu studio project={PROJECT} game="The Last Light" moments={MOMENTS} begin={begin} rooms={debugRooms} go={debugGo} items={debugItems} held={() => carried} give={(id) => { runtime?.runScript([act.giveItem(id)], { lane: "debug" }); }}
        where={() => { if (!runtime) return null; const [x, y] = feet(), at = corner(); return { room: getSceneState().sceneId, x: Math.round(x + at[0]), y: Math.round(y + at[1]) }; }} state={() => ({ brief: { idioma: lang }, save: flags })} more={(copy) => <DebugPicture base={PICTURE} screen={presentation} onScreen={present} onCopy={copy} />} />
    </main>
  );
}
