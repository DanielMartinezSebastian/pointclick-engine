"use client";
// The game on the screen: the room with its camera, what is said, the order being put together and the panel of the game.
import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { createGameRuntime, getVerbState, useVerbStore, resetGameState, type GameRuntime } from "@pointclick-engine/engine-core";
import { getCurtainState } from "@pointclick-engine/engine-core/advanced";
import { aimAt, GameViewportView, loadImagePacks, preloadImages, skipSpeech, useFullscreen, useGameViewportController, usePixelStage, useSpokenLine, useTouchMouseButtons, type PixelCameraView, type SpeechBubbleProps, type TouchAim } from "@pointclick-engine/engine-renderer-r3f";
import { ScreenEffect } from "../../components/screen-effect/ScreenEffect";
import { WalkableFloor } from "../../components/debug/WalkableFloor";
import { screenChoice } from "../../components/screen-effect/screens";
import { ASSETS, boxOf, iconOf, JOES, nameOf, QUEEN_CONTENT, SCALE, sceneOf, VIEW } from "../../../demo-content/queen";
import { createDirector, type Director, type Line, type Saved } from "../../../demo-content/queen/director";
import type { Option } from "../../../demo-content/queen/logic/talk";
import { bits, TEXTS, VERB, VERB_NAMES, type QueenVerb } from "../../../demo-content/queen/logic/world";
import { CREDITS } from "../../../demo-content/queen/troupe";
import { read, type Words } from "../../../demo-content/queen/words";
import { Control } from "./Controls";
import { GameText } from "./GameText";
import { Answers, Command } from "./PanelText";
import { audio, prefer, preferences, useQueenPreferences, useFill } from "./preferences";
import { isMusic, playNoise, playSong, resumeMusic, silence, voice } from "./sound";
import type { Strings } from "./strings";
import own from "./queen.module.css";

// ── What is said: each phrase, as long as its voice ──
let line: Line | null = null, speech: Line | null = null;
/** The columns of the room that are seen now, and the first row: the text does not leave them. */
let visible: [number, number] = [0, VIEW[0]], firstRow = 0;
/** How much the letters grow over the room so that their strokes come out even (`GameText`). */
let stretch: [number, number] = [1, 1];
/** Without voices it is read: then the text speed rules. */
const mute = () => audio.getEffectiveVolume("voice") === 0;
const listeners = new Set<() => void>();
const setSpeech = (next: typeof speech) => { speech = next; listeners.forEach((l) => l()); };
function QueenSpeech(props: SpeechBubbleProps) {
  const { text, visible: shown, trigger } = props;
  useSpokenLine(props, { duration: (said) => (900 + said.length * 55) * 2 ** (1 - 2 * preferences().textSpeed) });
  useEffect(() => {
    if (!shown || !text || !line) return;
    setSpeech(line);
    return () => setSpeech(null);
  }, [shown, text, trigger]);
  // The engine expects something that lives inside the scene.
  useFrame(() => undefined);
  return null;
}
function Speech({ words }: { words: Words | null }) {
  // It is painted again when the camera moves too.
  const [now, setNow] = useState(speech), [, moved] = useReducer((n: number) => n + 1, 0), { subtitles } = useQueenPreferences();
  useEffect(() => { const update = () => { setNow(speech); moved(); }; listeners.add(update); return () => { listeners.delete(update); }; }, []);
  return now && (subtitles || mute()) ? <GameText text={read(words, now.text)} color={now.ink} at={now.at} pinned={now.pinned} bounds={[...visible]} top={firstRow} stretch={stretch} /> : null;
}

function Viewport({ runtime, director, first, coat, curtain }: { runtime: GameRuntime; director: Director | null; first: string; coat: number; /** It also covers the texts and the credits. */ curtain: RefObject<HTMLElement | null> }) {
  const controller = useGameViewportController({ runtime, initialSceneId: first, curtain });
  // The doors are in the tables of the game: the engine does not see them in the scene.
  const sceneAhead = useCallback(() => ({ scenes: director?.nearby().map(sceneOf) ?? [] }), [director]);
  return <GameViewportView controller={controller} sceneAhead={sceneAhead} layout="container" dpr={1} curtainColor="#000" character={JOES[coat] ?? JOES[0]!} speechBubble={QueenSpeech} voice={voice} canvasChildren={<WalkableFloor />}
    overlay={<div hidden data-testid="queen-status" data-scene={controller.sceneId} data-speech={controller.speechVisible ? "on" : "off"} />} />;
}

/** The column where a page of credits starts says how it is aligned. */
const LEFT_PAGE = 60, RIGHT_PAGE = 155, MARGIN = 5;
/** The credits: each page lasts its seconds or, if it does not say, until the scene changes room. */
function Credits({ name, room, words, onOver }: { name: string; room: number; words: Words | null; onOver: () => void }) {
  const pages = CREDITS[name] ?? [], [at, setAt] = useState({ page: 0, room }), page = pages[at.page];
  if (page && page.wait === undefined && at.room !== room) setAt({ page: at.page + 1, room });
  useEffect(() => { if (!page?.wait) return; const timer = setTimeout(() => setAt((now) => ({ page: now.page + 1, room })), page.wait * 1000); return () => clearTimeout(timer); }, [page, room]);
  const over = useRef(onOver), ended = !page;
  useEffect(() => { over.current = onOver; }, [onOver]);
  useEffect(() => { if (ended) over.current(); }, [ended]);
  if (!page) return null;
  // A translated phrase measures something else: it is aligned like its page, on the left, in the middle or against the right margin.
  const first = page.lines[0]![0], place = (x: number, moved: boolean): CSSProperties => (!moved || first < LEFT_PAGE && x === first ? { left: `calc(var(--px) * ${x})` } : first >= RIGHT_PAGE ? { right: `calc(var(--px) * ${MARGIN})` } : { left: "50%", transform: "translateX(-50%)" });
  return <div className={own.credits}>{page.lines.map(([x, y, line, color], i) => { const text = line.trimEnd(), said = text.replace(text.trimStart(), (own) => read(words, own)); return <span key={i} style={{ ...place(x, said !== text), top: `calc(var(--py) * ${y})` }}><GameText text={said} color={color} left /></span>; })}</div>;
}

// ── The panel ──
/** The drawings of the original panel, from left to right. */
const PANEL: QueenVerb[] = [VERB.OPEN, VERB.CLOSE, VERB.MOVE, VERB.GIVE, VERB.LOOK, VERB.PICK_UP, VERB.TALK, VERB.USE];
const KEYS: Record<string, QueenVerb> = { o: VERB.OPEN, c: VERB.CLOSE, m: VERB.MOVE, g: VERB.GIVE, l: VERB.LOOK, p: VERB.PICK_UP, t: VERB.TALK, u: VERB.USE };
/** The engine keeps the half-said order: the chosen verb and, with "use" and "give", the first thing pointed at. */
const choose = (verb: QueenVerb, first = 0) => getVerbState().select(verb || null, first ? String(first) : null);
const WITH = 11, TO = 12, INK = { hint: "#7fd3ff", chosen: "#ffffff", answer: "#bbbbbb", pointed: "#ffff30", names: "#9ff0a0" };
const verbName = (words: Words | null, verb: QueenVerb) => { const name = read(words, VERB_NAMES[verb]); return name[0]!.toUpperCase() + name.slice(1); };
/** The flash of the explosion: in the game, barely a step of the palette. */
const FLASH_MS = 80;
const NAMES_MS = 4000, NOTICE_MS = 3500;
/** A long press is the right button; two fingers are for the camera. */
const TOUCH = { twoFingerSecondary: false }, RIGHT = 2;
/**
 * Over the room, the letters grow with the zoom only up to what they would measure with the whole room across; on small screens, up to this (CSS px
 * per column).
 */
const LETTER_PX = 2.2;
/** From Joe's feet to the middle of his body, in rows. */
const WAIST = 30;

/** In the backpack the buttons are already big. */
const SHELF = { ...TOUCH, aim: (() => null) as TouchAim };

/** The rows of the game that are seen: a whole scene, or the room with the order and the panel. */
const VIEW_ROWS = { full: 200, room: 202 };

/** What has to be painted. The game changes on its own: each change publishes a new picture of it, and the interface only looks at the picture. */
interface Snapshot { room: number; columns: number; rows: number; busy: boolean; inScene: boolean; coat: number; items: { n: number; name: string; icon: number }[] }
interface Pointed { n: number; name: string; verb: QueenVerb }
const NOWHERE: Pointed = { n: 0, name: "", verb: VERB.WALK };
function photograph(director: Director): Snapshot {
  const { world } = director, { room } = director.view();
  return {
    room: room?.id ?? 0, columns: room?.size[0] ?? VIEW[0], rows: room?.size[1] ?? VIEW[1], busy: director.busy(), inScene: director.inScene(), coat: world.state(19),
    items: world.inventory().map((n) => ({ n, name: nameOf(world.item(n, "name")), icon: world.item(n, "frame") })),
  };
}
const nameFor = ({ world }: Director, n: number) => (n ? nameOf(n > 0 ? world.get(n, "name") : world.item(-n, "name")) : "");
const pointed = (director: Director | null, n: number): Pointed => (director && n ? { n, name: nameFor(director, n), verb: director.defaultVerb(n) } : NOWHERE);

/** Where what is said can go, and at what size: whole pixels of the screen, and without going under our controls if they are over the room. */
function placeSpeech(view: PixelCameraView, { width, dpr }: { width: number; dpr: number }, fit: HTMLElement, controls: HTMLElement | null) {
  const [px, py] = view.pixel, largest = Math.max(LETTER_PX, width / VIEW[0]), letter = Math.max(1, Math.round(Math.min(px, largest) * dpr)), sharp: [number, number] = [letter / (px * dpr), Math.max(1, Math.round((letter * py) / px)) / (py * dpr)];
  const box = fit.getBoundingClientRect(), bar = controls?.getBoundingClientRect(), covered = bar && bar.height && bar.top < box.bottom && bar.left < box.right ? bar.bottom - box.top + 4 : 0, clearRow = view.y + covered / py;
  const moved = sharp[0] !== stretch[0] || view.x !== visible[0] || view.x + view.columns !== visible[1] || clearRow !== firstRow;
  visible = [view.x, view.x + view.columns]; firstRow = clearRow; stretch = sharp;
  if (moved && speech) listeners.forEach((l) => l());
}

export interface GameHandle { director: Director; runtime: GameRuntime }
export function GameScreen({ start, intro, t, words, onReady, onSettled, onMenu, onJournal, onEnd, paused }: {
  /** The saved game to go on with; without it, a new one starts (`intro`, with the introduction). */
  start: Saved | null; intro: boolean; t: Strings;
  /** The translated texts; without them, the original ones. */
  words: Words | null; onReady: (game: GameHandle | null) => void; onSettled: () => void; onMenu: () => void; onJournal: () => void; onEnd: () => void; paused: boolean;
}) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), [director, setDirector] = useState<Director | null>(null);
  const order = { verb: useVerbStore((s) => (s.selected ?? VERB.NONE) as QueenVerb), first: useVerbStore((s) => Number(s.itemId ?? 0)) };
  const [over, setOver] = useState(NOWHERE), [question, setQuestion] = useState<{ options: Option[]; answer: (index: number) => void } | null>(null);
  const [credits, setCredits] = useState<string | null>(null), [now, setNow] = useState<Snapshot | null>(null), [dark, setDark] = useState(false), [effect, setEffect] = useState<"flash" | "shake" | null>(null), [names, setNames] = useState<{ text: string; at: [number, number] }[]>([]);
  const handlers = useRef({ onSettled, onEnd, onJournal }), rolled = useRef<(() => void) | null>(null), rolling = useRef<string | null>(null);
  useEffect(() => { handlers.current = { onSettled, onEnd, onJournal }; }, [onSettled, onEnd, onJournal]);

  useEffect(() => {
    resetGameState();
    void loadImagePacks(`${ASSETS}/packs/index.json`);
    const created = createGameRuntime(QUEEN_CONTENT);
    const directing = createDirector(created, {
      line: (next) => { line = next; }, preload: preloadImages, end: () => handlers.current.onEnd(), journal: () => handlers.current.onJournal(),
      changed: () => { setNow(photograph(directing)); if (!directing.busy()) handlers.current.onSettled(); },
      choose: (options) => new Promise((answer) => setQuestion({ options, answer: (index) => { setQuestion(null); answer(index); } })),
      song: (id) => { playSong(id); if (isMusic(id)) directing.world.remember("song", id); },
      noise: playNoise, credits: (name) => { setCredits(name); rolling.current = name; if (!name) rolled.current?.(); }, creditsOver: () => (rolling.current ? new Promise((done) => { rolled.current = done; }) : Promise.resolve()),
      effect: (what) => { if (what === "dark" || what === "light") setDark(what === "dark"); else { setEffect(what); setTimeout(() => setEffect(null), what === "flash" ? FLASH_MS : 250); } },
    });
    onReady({ director: directing, runtime: created });
    if (new URLSearchParams(location.search).has("test")) Object.assign(window, { queen: directing, queenAsk: (options: Option[]) => setQuestion({ options, answer: () => setQuestion(null) }) });
    if (start) void directing.load(start).then(() => { const song = directing.world.recall("song"); if (song) playSong(song); });
    else void directing.begin(intro);
    queueMicrotask(() => { setRuntime(created); setDirector(directing); });
    return () => { onReady(null); silence(); created.dispose(); setRuntime(null); setDirector(null); setQuestion(null); resetGameState(); };
    // The game is set on mounting: changing it is mounting another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Camera ──
  const touchRef = useRef<HTMLDivElement>(null), barRef = useRef<HTMLDivElement>(null), curtainRef = useRef<HTMLDivElement>(null);
  const [fill, setFill] = useFill(), { bare, screen: old, tint, strength, moving } = useQueenPreferences();
  const columns = now?.columns ?? VIEW[0], rows = now?.rows ?? VIEW[1], full = rows > VIEW[1];
  const screen = useFullscreen(), zoom = useRef(1), scene = useRef({ where: -1, acting: false });
  /** A finger that lands close to something points at it: its zones belong to the game, not to the engine. */
  const aim = useCallback<TouchAim>((x, y) => {
    const box = touchRef.current?.getBoundingClientRect();
    if (!director || !box) return null;
    const sx = box.width / columns, sy = box.height / rows;
    let near = director.touchable().map(([n, x0, y0, x1, y1]) => ({ n, left: box.left + x0 * sx, top: box.top + y0 * sy, right: box.left + x1 * sx, bottom: box.top + y1 * sy }));
    for (;;) {
      const hit = aimAt([x, y], near);
      if (!hit) return null;
      const [ax, ay] = hit.at;
      // Something else, maybe hidden, may cover that point: then, the next one.
      if (director.under((ax - box.left) / sx, (ay - box.top) / sy) === near[hit.index]!.n) return { x: ax, y: ay };
      near = near.filter((_, index) => index !== hit.index);
    }
  }, [director, columns, rows]);
  const { fitRef, roomRef, roomStyle, camera, press: holding } = usePixelStage({
    grid: [columns, rows], pixel: SCALE, deadZone: 0, smoothing: 0.12, wheel: fill && !full, touchRef, touch: { ...TOUCH, aim, mouse: fill && !full },
    before: () => {
      const shown = director?.view(), room = shown?.room, fit = fitRef.current;
      if (!director || !shown || !fit || !room || room.size[0] !== columns || room.size[1] !== rows) return false; // React has not changed room yet
      // Scenes are seen at their size, and the chosen zoom comes back at the end. If the scene takes the camera along a wide room, only the
      // original's screen is shown: there are pieces waiting outside it.
      if (director.inScene() !== scene.current.acting) { scene.current.acting = !scene.current.acting; camera.setZoom(scene.current.acting || full ? 1 : zoom.current); }
      const boxed = shown.framing !== null && scene.current.acting && columns > VIEW[0];
      if (boxed !== (fit.dataset.boxed !== undefined)) { if (boxed) fit.dataset.boxed = ""; else delete fit.dataset.boxed; }
    },
    // The room arrives under the curtain: the camera is already in place when it opens. If the whole of it is not seen, it goes with the speaker too.
    follow: (_, view) => {
      const { room, x, framing } = director!.view();
      if (!full && !scene.current.acting) zoom.current = camera.zoom;
      const close = view !== null && (view.rows < rows - 1 || view.columns < VIEW[0] - 1), talking = close && speech ? speech.at : null, jump = room!.id !== scene.current.where || getCurtainState().phase !== "open" || framing?.exact === true;
      scene.current.where = room!.id;
      return { target: [x, close && !director!.inScene() ? director!.joeAt().y - WAIST : rows / 2], jump, speaker: framing ? null : talking, conversation: framing ? false : question ? "waiting" : close && director!.busy() };
    },
    onView: (view, space) => placeSpeech(view, space, fitRef.current!, barRef.current),
  });
  // The chosen zoom stays on changing room; on changing view it starts again.
  useEffect(() => { zoom.current = 1; }, [fill]);
  useEffect(() => { camera.setZoom(full ? 1 : zoom.current); }, [camera, full, fill]);
  const shelf = useRef<HTMLDivElement>(null);
  useTouchMouseButtons(shelf, SHELF);

  /**
   * Points at something: it completes the order, if there is one. Without it, as in the original, left goes (or looks, in the backpack) and right
   * does whatever suits that thing.
   */
  const pick = (n: number, right: boolean) => {
    if (!director?.free()) return;
    const { world } = director;
    const verb = order.verb || (right ? director.defaultVerb(n) : n > 0 ? VERB.WALK : VERB.LOOK), state = n > 0 ? world.get(n, "state") : world.item(-n, "state");
    if (!order.first && (verb === VERB.GIVE || (verb === VERB.USE && bits.needsOther(state) && !(n > 0 && world.get(n, "entry"))))) { choose(verb, n); return; }
    choose(VERB.NONE);
    void (order.first ? director.do(verb, order.first, n) : director.do(verb, n));
  };
  const pixel = (e: PointerEvent<HTMLElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * columns, ((e.clientY - r.top) / r.height) * rows]; };
  const press = (x: number, y: number, right: boolean) => {
    if (!director || paused) return;
    if (skipSpeech()) return;
    // As in the original, the order says what is being done: the left button goes.
    const n = director.under(x, y), here = pointed(director, n);
    setOver(right || order.verb ? here : { ...here, verb: VERB.WALK });
    if (!director.free()) return;
    if (n) pick(n, right); else { choose(VERB.NONE); void director.walkTo(Math.round(x), Math.round(y)); }
  };
  const unlock = () => { voice.player.unlock(); resumeMusic(); };
  const [notice, setNotice] = useState<"bare" | "help" | null>(null), idle = now !== null && !now.busy;
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(null), NOTICE_MS); return () => clearTimeout(timer); }, [notice]);
  const strip = useCallback((next: boolean) => { prefer({ bare: next }); setNotice(next ? "bare" : null); }, []);
  // And at the end it says again what can be done.
  useEffect(() => { if (idle && director) queueMicrotask(() => setOver((now) => pointed(director, now.n))); }, [idle, director]);
  // The first time they can play, how to play.
  useEffect(() => { if (idle && !preferences().helped) { prefer({ helped: true }); queueMicrotask(() => setNotice("help")); } }, [idle]);

  useEffect(() => {
    if (paused || !director) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      if (e.key === "Escape") { if (director.inScene() && !question) director.skip(); else if (director.busy()) onMenu(); else onJournal(); }
      else if (e.key.toLowerCase() === "h") strip(!bare);
      else if (e.key.toLowerCase() === "f") void screen.toggle();
      else if (e.key.toLowerCase() === "j") { if (!director.busy()) onJournal(); }
      else if (KEYS[e.key.toLowerCase()] && director.free()) choose(KEYS[e.key.toLowerCase()]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [director, paused, question, onMenu, onJournal, bare, strip, screen]);
  useEffect(() => { if (!names.length) return; const timer = setTimeout(() => setNames([]), NAMES_MS); return () => clearTimeout(timer); }, [names]);
  /** The names of what can be touched, over each thing. */
  const showNames = () => {
    if (!director || director.busy() || names.length) { setNames([]); return; }
    const { world } = director;
    setNames(world.objectsOf(world.room()).filter((n) => world.visible(n)).flatMap((n) => { const [x0, y0, x1, y1] = boxOf(n); return x1 > x0 + 2 ? [{ text: nameFor(director, n), at: [(x0 + x1) / 2, (y0 + y1) / 2 + 6] as [number, number] }] : []; }));
  };

  const verb = order.verb || over.verb, busy = now?.busy ?? true;
  const command = busy && !over.n && !order.verb ? "" : [verbName(words, verb), ...(order.first && director ? [read(words, nameFor(director, order.first)), read(words, TEXTS.verbs[(order.verb === VERB.GIVE ? TO : WITH) - 1]!)] : []), over.n !== order.first ? read(words, over.name) : ""].filter(Boolean).join(" ");
  const slide = (way: number) => shelf.current?.scrollBy({ left: way * shelf.current.clientWidth, behavior: "smooth" });
  const inScene = now?.inScene ?? false, items = now?.items ?? [];
  return (
    <div className={own.game} data-full={full || undefined} data-fill={(fill && !full) || undefined} onPointerDownCapture={unlock}>
      <div ref={fitRef} className={own.view} data-effect={effect ?? undefined} data-acting={(inScene && !question) || undefined}>
        <div ref={roomRef} className={own.room} data-queen-room="" style={{ ...roomStyle, "--px": `${SCALE[0]}px`, "--py": `${SCALE[1]}px` } as CSSProperties}>
          {runtime && now && <Viewport runtime={runtime} director={director} first={sceneOf(now.room)} curtain={curtainRef} coat={now.coat} />}
          {dark && <div className={own.dark} />}
          <Speech words={words} />
          {names.map(({ text, at }, i) => <GameText key={i} text={read(words, text)} color={INK.names} at={at} bounds={[0, columns]} max={110} stretch={stretch} />)}
          {/* Dragging and pinching move the camera (`useTouchMouseButtons`), and send touches again as mouse clicks: a loose finger does not count. */}
          <div ref={touchRef} className={own.touch} data-testid="queen-room" style={{ touchAction: "none" }}
            onContextMenu={(e) => e.preventDefault()}
            onPointerMove={(e) => { if (!director?.free()) return; const n = director.under(...pixel(e)); if (n !== over.n) setOver(pointed(director, n)); }}
            onPointerUp={(e) => { if ((e.button === 0 || e.button === RIGHT) && e.pointerType !== "touch") press(...pixel(e), e.button === RIGHT); }} onPointerLeave={() => setOver(NOWHERE)} />
        </div>
        <div ref={curtainRef} data-curtain="" className={own.curtain} />
        {effect === "flash" && <div className={own.flash} />}
        {credits && <Credits key={credits} name={credits} room={now?.room ?? 0} words={words} onOver={() => rolled.current?.()} />}
        {notice && !(notice === "help" && !idle) && <p role="status" className={own.notice}>{notice === "bare" ? t.bareNow : matchMedia("(pointer: coarse)").matches ? t.helpTouch : t.helpMouse}</p>}
        {holding && <i className={own.holding} style={{ left: holding.x, top: holding.y, animationDuration: `${holding.longPressMs}ms` }} />}
      </div>
      {!question && <Command text={command} color={order.verb ? INK.chosen : INK.hint} />}
      {question ? (
        <Answers options={question.options} words={words} ink={INK} enabled={!paused} onAnswer={question.answer} />
      ) : (
        <div className={own.panel} data-idle={busy || undefined}>
          <div className={own.verbs}>{PANEL.map((v, i) => <button key={v} type="button" aria-label={verbName(words, v)} title={verbName(words, v)} aria-pressed={order.verb === v} style={{ "--i": i } as CSSProperties} onClick={() => { if (director?.free()) choose(order.verb === v ? VERB.NONE : v); }} />)}</div>
          <div className={own.arrows}><button type="button" aria-label={t.less} onClick={() => slide(-1)} /><button type="button" aria-label={t.more} onClick={() => slide(1)} /></div>
          <div ref={shelf} className={own.items} data-testid="queen-items">{items.map(({ n, name, icon }) => (
            <button key={n} type="button" aria-label={read(words, name)} title={read(words, name)} aria-pressed={order.first === -n} onPointerEnter={() => { if (director?.free()) setOver(pointed(director, -n)); }} onPointerLeave={() => setOver(NOWHERE)} onClick={() => pick(-n, false)} onContextMenu={(e) => { e.preventDefault(); pick(-n, true); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" src={iconOf(icon)} />
            </button>
          ))}</div>
        </div>
      )}
      <ScreenEffect pulse={now?.room} choice={screenChoice({ screen: old, tint, strength, moving })} rows={full ? VIEW_ROWS.full : VIEW_ROWS.room} />
      <div ref={barRef} className={own.bar} role="toolbar" aria-label={t.menu} data-testid="queen-bar">
        {inScene && !question && <Control icon="skip" label={t.skip} wide onClick={() => director?.skip()} />}
        {!inScene && !full && <Control icon="names" label={t.names} aria-pressed={names.length > 0} disabled={busy} onClick={showNames} />}
        <span className={own.mouseOnly}>
          <Control icon={fill ? "shrink" : "extend"} label={fill ? t.original : t.fill} aria-pressed={fill} onClick={() => setFill(!fill)} />
          <Control icon="hide" label={t.bare} onClick={() => strip(true)} />
        </span>
        {screen.can && <Control icon={screen.on ? "window" : "full"} label={screen.on ? t.window : t.full} aria-pressed={screen.on} data-testid="queen-full" onClick={() => void screen.toggle()} />}
        <Control icon="menu" label={t.settings} data-testid="queen-menu" onClick={onMenu} />
      </div>
    </div>
  );
}
