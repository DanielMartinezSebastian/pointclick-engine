"use client";
// La partida en pantalla: la sala con su cámara, lo que se dice, la orden que se está montando y el panel del juego.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";
import { useFrame } from "@react-three/fiber";
import { createGameRuntime, resetGameState, type GameRuntime } from "@pointclick-engine/engine-core";
import { copyGameFrame, createPixelCamera, GameViewportView, loadImagePacks, preloadImages, useGameViewportController, useTouchMouseButtons, type PinchStep, type SpeechBubbleProps } from "@pointclick-engine/engine-renderer-r3f";
import { ScreenEffect } from "../../components/screen-effect/ScreenEffect";
import { screenChoice } from "../../components/screen-effect/screens";
import { ASSETS, boxOf, iconOf, JOES, nameOf, QUEEN_CONTENT, SCALE, sceneOf, VIEW } from "../../../demo-content/queen";
import { createDirector, type Director, type Line, type Saved } from "../../../demo-content/queen/director";
import type { Option } from "../../../demo-content/queen/logic/talk";
import { bits, TEXTS, VERB, type QueenVerb } from "../../../demo-content/queen/logic/world";
import { CREDITS } from "../../../demo-content/queen/troupe";
import { read, type Words } from "../../../demo-content/queen/words";
import { Control } from "./Controls";
import { toggleFullscreen, useFullscreen } from "./fullscreen";
import { GameText } from "./GameText";
import { Answers, Command } from "./PanelText";
import { onPreferences, prefer, preferences, serverPreferences, useFill } from "./preferences";
import { audio, isMusic, playNoise, playSong, recording, resumeMusic, silence, voices } from "./sound";
import type { Strings } from "./strings";
import own from "./queen.module.css";

// ── Lo que se dice: cada frase, lo que dura su voz ──
let line: Line | null = null, skipLine: (() => void) | null = null, speech: Line | null = null;
/** Las columnas de la sala que se ven ahora, y la primera fila: el texto no se sale de ellas. */
let visible: [number, number] = [0, VIEW[0]], firstRow = 0;
/** Lo que crece la letra sobre la sala para que sus trazos salgan iguales (`GameText`). */
let stretch: [number, number] = [1, 1];
/** Sin voces se lee: entonces manda la velocidad del texto. */
const mute = () => audio.getEffectiveVolume("voice") === 0;
const listeners = new Set<() => void>();
const setSpeech = (next: typeof speech) => { speech = next; listeners.forEach((l) => l()); };
function QueenSpeech({ text, visible: shown, trigger, onDismiss, onTypingDone }: SpeechBubbleProps) {
  const callbacks = useRef({ onDismiss, onTypingDone });
  useEffect(() => { callbacks.current = { onDismiss, onTypingDone }; }, [onDismiss, onTypingDone]);
  useEffect(() => {
    if (!shown || !text || !line) return;
    let stop = () => {};
    const over = () => { skipLine = null; callbacks.current.onDismiss?.(); };
    const byLength = () => { const timer = setTimeout(over, (900 + text.length * 55) * 2 ** (1 - 2 * preferences().textSpeed)); stop = () => clearTimeout(timer); };
    callbacks.current.onTypingDone?.(trigger);
    setSpeech(line);
    if (mute()) byLength(); else stop = voices.say(recording(line.voice), { onEnd: over, onFail: byLength });
    skipLine = () => { stop(); over(); };
    return () => { skipLine = null; stop(); setSpeech(null); };
  }, [shown, text, trigger]);
  // El motor espera algo que vivir dentro de la escena.
  useFrame(() => undefined);
  return null;
}
function Speech({ words }: { words: Words | null }) {
  // También se repinta cuando la cámara se mueve.
  const [now, setNow] = useState(speech), [, moved] = useReducer((n: number) => n + 1, 0), { subtitles } = useSyncExternalStore(onPreferences, preferences, serverPreferences);
  useEffect(() => { const update = () => { setNow(speech); moved(); }; listeners.add(update); return () => { listeners.delete(update); }; }, []);
  return now && (subtitles || mute()) ? <GameText text={read(words, now.text)} color={now.ink} at={now.at} pinned={now.pinned} bounds={[...visible]} top={firstRow} stretch={stretch} /> : null;
}

// ── Entre plano y plano de una escena ──
/** Lo que dura el fundido del juego: dieciséis pasos de su paleta. */
const FADE_MS = 340, ARRIVAL_MS = 4000, SETTLE_FRAMES = 3;
/** Lo que tapa el cambio de sala, encima de todo lo de la sala: el último fotograma o el negro. */
let veil: { cut: boolean; since: number } | null = null;
const after = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });
function veils(el: () => HTMLCanvasElement | null) {
  return {
    async leave(cut: boolean) {
      const cover = el(), view = cover?.parentElement?.getBoundingClientRect(), canvas = cover?.parentElement?.querySelector("canvas:not([data-veil])")?.getBoundingClientRect();
      veil = { cut, since: performance.now() };
      if (!cover || !view || !canvas) return;
      const ctx = cover.getContext("2d")!, whole = document.createElement("canvas"), dpr = window.devicePixelRatio || 1;
      cover.width = Math.round(view.width * dpr); cover.height = Math.round(view.height * dpr);
      ctx.fillRect(0, 0, cover.width, cover.height);
      if (cut && copyGameFrame(whole)) { ctx.imageSmoothingEnabled = false; ctx.drawImage(whole, (canvas.x - view.x) * dpr, (canvas.y - view.y) * dpr, canvas.width * dpr, canvas.height * dpr); }
      cover.style.transition = cut ? "none" : `opacity ${FADE_MS}ms linear`; cover.style.opacity = "1";
      if (!cut) await after(FADE_MS);
    },
    async arrive() {
      const cover = el(), curtain = () => document.querySelector<HTMLElement>("[data-curtain]"), from = performance.now();
      // La cortina del motor se levanta cuando la sala está entera; el lienzo, además, tiene que haber tomado su tamaño y haberse pintado.
      const fits = () => { const canvas = document.querySelector<HTMLCanvasElement>("[data-queen-room] canvas"), room = canvas?.closest("[data-queen-room]"); return canvas && room ? Math.abs(canvas.clientWidth - room.clientWidth) < 2 && Math.abs(canvas.clientHeight - room.clientHeight) < 2 : true; };
      while ((curtain()?.style.opacity !== "0" || !fits()) && performance.now() - from < ARRIVAL_MS) await new Promise(requestAnimationFrame);
      for (let i = 0; i < SETTLE_FRAMES; i++) await new Promise(requestAnimationFrame);
      const cut = veil?.cut;
      veil = null;
      if (cover) { cover.style.transition = cut ? "none" : `opacity ${FADE_MS}ms linear`; cover.style.opacity = "0"; }
      if (!cut) await after(FADE_MS);
    },
  };
}

function Viewport({ runtime, first, coat }: { runtime: GameRuntime; first: string; coat: number }) {
  const controller = useGameViewportController({ runtime, initialSceneId: first, holdFrame: () => veil !== null });
  return <GameViewportView controller={controller} layout="container" dpr={1} curtainColor="#000" character={JOES[coat] ?? JOES[0]!} speechBubble={QueenSpeech}
    overlay={<div hidden data-testid="queen-status" data-scene={controller.sceneId} data-speech={controller.speechVisible ? "on" : "off"} />} />;
}

/** La columna donde empieza una página de créditos dice cómo va alineada. */
const LEFT_PAGE = 60, RIGHT_PAGE = 155, MARGIN = 5;
/** Los créditos: cada página dura sus segundos o, si no los dice, hasta que la escena cambia de sala. */
function Credits({ name, room, words, onOver }: { name: string; room: number; words: Words | null; onOver: () => void }) {
  const pages = CREDITS[name] ?? [], [at, setAt] = useState({ page: 0, room }), page = pages[at.page];
  if (page && page.wait === undefined && at.room !== room) setAt({ page: at.page + 1, room });
  useEffect(() => { if (!page?.wait) return; const timer = setTimeout(() => setAt((now) => ({ page: now.page + 1, room })), page.wait * 1000); return () => clearTimeout(timer); }, [page, room]);
  const over = useRef(onOver), ended = !page;
  useEffect(() => { over.current = onOver; }, [onOver]);
  useEffect(() => { if (ended) over.current(); }, [ended]);
  if (!page) return null;
  // Una frase traducida mide otra cosa: se alinea como su página, a la izquierda, en el centro o contra el margen derecho.
  const first = page.lines[0]![0], place = (x: number, moved: boolean): CSSProperties => (!moved || first < LEFT_PAGE && x === first ? { left: `calc(var(--px) * ${x})` } : first >= RIGHT_PAGE ? { right: `calc(var(--px) * ${MARGIN})` } : { left: "50%", transform: "translateX(-50%)" });
  return <div className={own.credits}>{page.lines.map(([x, y, line, color], i) => { const text = line.trimEnd(), said = text.replace(text.trimStart(), (own) => read(words, own)); return <span key={i} style={{ ...place(x, said !== text), top: `calc(var(--py) * ${y})` }}><GameText text={said} color={color} left /></span>; })}</div>;
}

// ── El panel ──
/** Los dibujos del panel original, de izquierda a derecha. */
const PANEL: QueenVerb[] = [VERB.OPEN, VERB.CLOSE, VERB.MOVE, VERB.GIVE, VERB.LOOK, VERB.PICK_UP, VERB.TALK, VERB.USE];
const KEYS: Record<string, QueenVerb> = { o: VERB.OPEN, c: VERB.CLOSE, m: VERB.MOVE, g: VERB.GIVE, l: VERB.LOOK, p: VERB.PICK_UP, t: VERB.TALK, u: VERB.USE };
/** El verbo elegido y, con «usar» y «dar», lo primero que se ha señalado. */
interface Order { verb: QueenVerb; first: number; name: string }
const NOTHING: Order = { verb: VERB.NONE, first: 0, name: "" }, WITH = 11, TO = 12, INK = { hint: "#7fd3ff", chosen: "#ffffff", answer: "#bbbbbb", pointed: "#ffff30", names: "#9ff0a0" };
const verbName = (words: Words | null, verb: QueenVerb) => { const name = read(words, TEXTS.verbs[verb - 1]!); return name[0]!.toUpperCase() + name.slice(1); };
/** El fogonazo de la explosión: en el juego, apenas un paso de paleta. */
const FLASH_MS = 80;
const NAMES_MS = 4000, NOTICE_MS = 3500;
/** La pulsación larga es el botón derecho; dos dedos son para la cámara. */
const TOUCH = { twoFingerSecondary: false }, RIGHT = 2;
/** La rueda acerca y aleja: cuánto por píxel de giro (el pellizco de un touchpad llega como rueda con Ctrl y gira mucho menos), y qué parte de lo pendiente se hace en cada fotograma. */
const WHEEL = 0.0016, WHEEL_PINCH = 0.01, WHEEL_EASE = 0.3, WHEEL_LINE_PX = 33;
/** Sobre la sala, la letra crece con el zoom solo hasta lo que mediría con la sala entera a lo ancho; en pantallas pequeñas, hasta esto (px CSS por columna). */
const LETTER_PX = 2.2;
/** De los pies de Joe al centro de su cuerpo, en filas. */
const WAIST = 30;

/** Las filas del juego que se ven: una escena entera, o la sala con la orden y el panel. */
const VIEW_ROWS = { full: 200, room: 202 };

/** Lo que hay que pintar. El juego cambia por su cuenta: cada cambio publica una foto nueva, y la interfaz solo mira la foto. */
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

export interface GameHandle { director: Director; runtime: GameRuntime }
export function GameScreen({ start, intro, t, words, onReady, onSettled, onMenu, onJournal, onEnd, paused }: {
  /** La partida que se sigue; sin ella, empieza una nueva (`intro`, con la presentación). */
  start: Saved | null; intro: boolean; t: Strings;
  /** Los textos traducidos; sin ellos, los originales. */
  words: Words | null; onReady: (game: GameHandle | null) => void; onSettled: () => void; onMenu: () => void; onJournal: () => void; onEnd: () => void; paused: boolean;
}) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), [director, setDirector] = useState<Director | null>(null);
  const [order, setOrder] = useState(NOTHING), [over, setOver] = useState(NOWHERE), [question, setQuestion] = useState<{ options: Option[]; answer: (index: number) => void } | null>(null);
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
      ...veils(() => veilRef.current),
      noise: playNoise, credits: (name) => { setCredits(name); rolling.current = name; if (!name) rolled.current?.(); }, creditsOver: () => (rolling.current ? new Promise((done) => { rolled.current = done; }) : Promise.resolve()),
      effect: (what) => { if (what === "dark" || what === "light") setDark(what === "dark"); else { setEffect(what); setTimeout(() => setEffect(null), what === "flash" ? FLASH_MS : 250); } },
    });
    onReady({ director: directing, runtime: created });
    if (new URLSearchParams(location.search).has("test")) Object.assign(window, { queen: directing, queenAsk: (options: Option[]) => setQuestion({ options, answer: () => setQuestion(null) }) });
    if (start) void directing.load(start).then(() => { const song = directing.world.recall("song"); if (song) playSong(song); });
    else void directing.begin(intro);
    queueMicrotask(() => { setRuntime(created); setDirector(directing); });
    return () => { onReady(null); silence(); created.dispose(); setRuntime(null); setDirector(null); setQuestion(null); resetGameState(); };
    // La partida se fija al montar: cambiarla es montar otra.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Cámara ──
  const fitRef = useRef<HTMLDivElement>(null), roomRef = useRef<HTMLDivElement>(null), touchRef = useRef<HTMLDivElement>(null), barRef = useRef<HTMLDivElement>(null), veilRef = useRef<HTMLCanvasElement>(null);
  const [fill, setFill] = useFill(), { bare, screen: old, tint, strength } = useSyncExternalStore(onPreferences, preferences, serverPreferences);
  const columns = now?.columns ?? VIEW[0], rows = now?.rows ?? VIEW[1], full = rows > VIEW[1];
  const camera = useMemo(() => createPixelCamera({ grid: [columns, rows], deadZone: 0, smoothing: 0.12 }), [columns, rows]);
  const screen = useFullscreen(), zoom = useRef(1), wheel = useRef({ left: 0, x: 0, y: 0 });
  // El zoom elegido sigue al cambiar de sala; al cambiar de vista se empieza de nuevo.
  useEffect(() => { zoom.current = 1; }, [fill]);
  useEffect(() => { camera.setZoom(full ? 1 : zoom.current); }, [camera, full, fill]);
  useEffect(() => {
    const fit = fitRef.current;
    if (!fit || !fill || full) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault(); // tampoco el zoom de la página
      const box = fit.getBoundingClientRect(), turned = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : 1);
      wheel.current = { left: wheel.current.left - turned * (e.ctrlKey ? WHEEL_PINCH : WHEEL), x: e.clientX - box.left, y: e.clientY - box.top };
    };
    fit.addEventListener("wheel", onWheel, { passive: false });
    return () => { fit.removeEventListener("wheel", onWheel); wheel.current.left = 0; };
  }, [fill, full]);
  const onDrag = useCallback((dx: number, dy: number) => camera.drag(dx, dy, performance.now()), [camera]);
  const onPinch = useCallback((step: PinchStep) => { const box = fitRef.current!.getBoundingClientRect(); camera.pinch({ ...step, x: step.x - box.left, y: step.y - box.top }, performance.now()); }, [camera]);
  const shelf = useRef<HTMLDivElement>(null), holding = useTouchMouseButtons(touchRef, { ...TOUCH, onDrag, onPinch, mouse: fill && !full }).press;
  useTouchMouseButtons(shelf, TOUCH);
  useEffect(() => {
    const fit = fitRef.current, room = roomRef.current;
    if (!fit || !room || !director) return;
    let frame = 0, painted = "", where = -1, acting = false;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const box = fit.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, { room: shown, x, framing } = director.view();
      if (!shown || shown.size[0] !== columns || shown.size[1] !== rows) return; // React aún no ha cambiado de sala
      // Las escenas se ven a su tamaño, y el zoom elegido vuelve al acabar. Si la escena lleva la cámara por una sala ancha, solo se enseña la pantalla del original: fuera de ella hay piezas esperando.
      if (director.inScene() !== acting) { acting = !acting; camera.setZoom(acting || full ? 1 : zoom.current); }
      const boxed = framing !== null && acting && columns > VIEW[0];
      if (boxed !== (fit.dataset.boxed !== undefined)) { if (boxed) fit.dataset.boxed = ""; else delete fit.dataset.boxed; }
      camera.resize([columns * SCALE[0], rows * SCALE[1]], [box.width, box.height], dpr);
      // La sala llega bajo el telón: la cámara ya está en su sitio al abrirse. Si no se ve entera, va también con quien habla.
      const turn = wheel.current;
      if (turn.left) { const step = Math.abs(turn.left) < 0.002 ? turn.left : turn.left * WHEEL_EASE; turn.left -= step; camera.pinch({ scale: Math.exp(step), x: turn.x, y: turn.y, dx: 0, dy: 0 }, now); }
      if (!full && !acting) zoom.current = camera.zoom;
      const before = camera.view(), close = before !== null && (before.rows < rows - 1 || before.columns < VIEW[0] - 1), talking = close && speech ? speech.at : null;
      camera.update(now, { target: (framing ? null : talking) ?? [x, close && !director.inScene() ? director.joeAt().y - WAIST : rows / 2], jump: shown.id !== where || veil !== null || framing?.exact === true, urgent: talking !== null });
      where = shown.id;
      const seen = camera.view();
      if (!seen) return;
      const [px, py] = seen.pixel, largest = Math.max(LETTER_PX, box.width / VIEW[0]), letter = Math.max(1, Math.round(Math.min(px, largest) * dpr)), sharp: [number, number] = [letter / (px * dpr), Math.max(1, Math.round((letter * py) / px)) / (py * dpr)];
      // Lo que se dice no se mete debajo de nuestros mandos, si están sobre la sala.
      const bar = barRef.current?.getBoundingClientRect(), covered = bar && bar.height && bar.top < box.bottom && bar.left < box.right ? bar.bottom - box.top + 4 : 0, clearRow = seen.y + covered / py;
      const moved = sharp[0] !== stretch[0] || seen.x !== visible[0] || seen.x + seen.columns !== visible[1] || clearRow !== firstRow;
      visible = [seen.x, seen.x + seen.columns]; firstRow = clearRow; stretch = sharp;
      if (moved && speech) listeners.forEach((l) => l());
      // La sala mide siempre lo que su dibujo, y se amplía de una pieza: si el lienzo cambiara de tamaño con el zoom, se borraría y se
      // repintaría un fotograma tarde, y la imagen daría saltos.
      const next = [seen.scale, Math.round((seen.x * seen.pixel[0] - (box.width - seen.width) / 2) * dpr) / dpr, Math.round((seen.y * seen.pixel[1] - (box.height - seen.height) / 2) * dpr) / dpr].join(); // más pequeña que el hueco, va en el centro
      if (next === painted) return;
      painted = next;
      const [scale, left, top] = next.split(",").map(Number) as [number, number, number];
      room.style.transform = `translate(${-left}px, ${-top}px) scale(${scale})`;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [camera, columns, rows, director, full]);

  /** Señala algo: completa la orden que haya. Sin ella, como en el original, el izquierdo va (o mira, en la mochila) y el derecho hace lo propio de esa cosa. */
  const pick = (n: number, right: boolean) => {
    if (!director?.free()) return;
    const { world } = director;
    const verb = order.verb || (right ? director.defaultVerb(n) : n > 0 ? VERB.WALK : VERB.LOOK), state = n > 0 ? world.get(n, "state") : world.item(-n, "state");
    if (!order.first && (verb === VERB.GIVE || (verb === VERB.USE && bits.needsOther(state) && !(n > 0 && world.get(n, "entry"))))) { setOrder({ verb, first: n, name: nameFor(director, n) }); return; }
    setOrder(NOTHING);
    void (order.first ? director.do(verb, order.first, n) : director.do(verb, n));
  };
  const pixel = (e: PointerEvent<HTMLElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * columns, ((e.clientY - r.top) / r.height) * rows]; };
  const press = (x: number, y: number, right: boolean) => {
    if (!director || paused) return;
    if (skipLine) { skipLine(); return; }
    const n = director.under(x, y);
    setOver(pointed(director, n));
    if (!director.free()) return;
    if (n) pick(n, right); else { setOrder(NOTHING); void director.walkTo(Math.round(x), Math.round(y)); }
  };
  const unlock = () => { voices.unlock(); resumeMusic(); };
  const [notice, setNotice] = useState<"bare" | "help" | null>(null), idle = now !== null && !now.busy;
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(null), NOTICE_MS); return () => clearTimeout(timer); }, [notice]);
  const strip = useCallback((next: boolean) => { prefer({ bare: next }); setNotice(next ? "bare" : null); }, []);
  // La primera vez que se puede jugar, cómo se juega.
  useEffect(() => { if (idle && !preferences().helped) { prefer({ helped: true }); queueMicrotask(() => setNotice("help")); } }, [idle]);

  useEffect(() => {
    if (paused || !director) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      if (e.key === "Escape") { if (director.inScene() && !question) director.skip(); else if (director.busy()) onMenu(); else onJournal(); }
      else if ((e.key === " " || e.key === ".") && skipLine) { e.preventDefault(); skipLine(); }
      else if (e.key.toLowerCase() === "h") strip(!bare);
      else if (e.key.toLowerCase() === "f") void toggleFullscreen();
      else if (e.key.toLowerCase() === "j") { if (!director.busy()) onJournal(); }
      else if (question && /^[1-9]$/.test(e.key)) { const option = question.options[Number(e.key) - 1]; if (option) question.answer(option.index); }
      else if (KEYS[e.key.toLowerCase()] && director.free()) setOrder({ ...NOTHING, verb: KEYS[e.key.toLowerCase()]! });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [director, paused, question, onMenu, onJournal, bare, strip]);
  useEffect(() => { if (!names.length) return; const timer = setTimeout(() => setNames([]), NAMES_MS); return () => clearTimeout(timer); }, [names]);
  /** Los nombres de lo que se puede tocar, encima de cada cosa. */
  const showNames = () => {
    if (!director || director.busy() || names.length) { setNames([]); return; }
    const { world } = director;
    setNames(world.objectsOf(world.room()).filter((n) => world.visible(n)).flatMap((n) => { const [x0, y0, x1, y1] = boxOf(n); return x1 > x0 + 2 ? [{ text: nameFor(director, n), at: [(x0 + x1) / 2, (y0 + y1) / 2 + 6] as [number, number] }] : []; }));
  };

  const verb = order.verb || over.verb, busy = now?.busy ?? true;
  const command = busy && !over.n && !order.verb ? "" : [verbName(words, verb), ...(order.first ? [read(words, order.name), read(words, TEXTS.verbs[(order.verb === VERB.GIVE ? TO : WITH) - 1]!)] : []), over.n !== order.first ? read(words, over.name) : ""].filter(Boolean).join(" ");
  const slide = (way: number) => shelf.current?.scrollBy({ left: way * shelf.current.clientWidth, behavior: "smooth" });
  const inScene = now?.inScene ?? false, items = now?.items ?? [];
  return (
    <div className={own.game} data-full={full || undefined} data-fill={(fill && !full) || undefined} onPointerDownCapture={unlock}>
      <div ref={fitRef} className={own.view} data-effect={effect ?? undefined} data-acting={(inScene && !question) || undefined}>
        <div ref={roomRef} className={own.room} data-queen-room="" style={{ width: columns * SCALE[0], height: rows * SCALE[1], "--px": `${SCALE[0]}px`, "--py": `${SCALE[1]}px` } as CSSProperties}>
          {runtime && now && <Viewport runtime={runtime} first={sceneOf(now.room)} coat={now.coat} />}
          {dark && <div className={own.dark} />}
          <Speech words={words} />
          {names.map(({ text, at }, i) => <GameText key={i} text={read(words, text)} color={INK.names} at={at} bounds={[0, columns]} max={110} stretch={stretch} />)}
          {/* Arrastrar y pellizcar mueven la cámara (`useTouchMouseButtons`); y reenvían los toques como clics de ratón: un dedo suelto no cuenta. */}
          <div ref={touchRef} className={own.touch} data-testid="queen-room" style={{ touchAction: "none" }}
            onContextMenu={(e) => e.preventDefault()}
            onPointerMove={(e) => { if (!director?.free()) return; const n = director.under(...pixel(e)); if (n !== over.n) setOver(pointed(director, n)); }}
            onPointerUp={(e) => { if ((e.button === 0 || e.button === RIGHT) && e.pointerType !== "touch") press(...pixel(e), e.button === RIGHT); }} onPointerLeave={() => setOver(NOWHERE)} />
        </div>
        <canvas ref={veilRef} data-veil="" className={own.veil} />
        {effect === "flash" && <div className={own.flash} />}
        {credits && <Credits key={credits} name={credits} room={now?.room ?? 0} words={words} onOver={() => rolled.current?.()} />}
        {notice && !(notice === "help" && !idle) && <p role="status" className={own.notice}>{notice === "bare" ? t.bareNow : matchMedia("(pointer: coarse)").matches ? t.helpTouch : t.helpMouse}</p>}
        {holding && <i className={own.holding} style={{ left: holding.x, top: holding.y, animationDuration: `${holding.longPressMs}ms` }} />}
      </div>
      {!question && <Command text={command} color={order.verb ? INK.chosen : INK.hint} />}
      {question ? (
        <Answers options={question.options} words={words} ink={INK} onAnswer={question.answer} />
      ) : (
        <div className={own.panel} data-idle={busy || undefined}>
          <div className={own.verbs}>{PANEL.map((v, i) => <button key={v} type="button" aria-label={verbName(words, v)} title={verbName(words, v)} aria-pressed={order.verb === v} style={{ "--i": i } as CSSProperties} onClick={() => { if (director?.free()) setOrder(order.verb === v ? NOTHING : { ...NOTHING, verb: v }); }} />)}</div>
          <div className={own.arrows}><button type="button" aria-label={t.less} onClick={() => slide(-1)} /><button type="button" aria-label={t.more} onClick={() => slide(1)} /></div>
          <div ref={shelf} className={own.items} data-testid="queen-items">{items.map(({ n, name, icon }) => (
            <button key={n} type="button" aria-label={read(words, name)} title={read(words, name)} aria-pressed={order.first === -n} onPointerEnter={() => { if (director?.free()) setOver(pointed(director, -n)); }} onPointerLeave={() => setOver(NOWHERE)} onClick={() => pick(-n, false)} onContextMenu={(e) => { e.preventDefault(); pick(-n, true); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" src={iconOf(icon)} />
            </button>
          ))}</div>
        </div>
      )}
      <ScreenEffect choice={screenChoice({ screen: old, tint, strength })} rows={full ? VIEW_ROWS.full : VIEW_ROWS.room} />
      <div ref={barRef} className={own.bar} role="toolbar" aria-label={t.menu} data-testid="queen-bar">
        {inScene && !question && <Control icon="skip" label={t.skip} wide onClick={() => director?.skip()} />}
        {!inScene && !full && <Control icon="names" label={t.names} aria-pressed={names.length > 0} disabled={busy} onClick={showNames} />}
        <span className={own.mouseOnly}>
          <Control icon={fill ? "shrink" : "extend"} label={fill ? t.original : t.fill} aria-pressed={fill} onClick={() => setFill(!fill)} />
          <Control icon="hide" label={t.bare} onClick={() => strip(true)} />
        </span>
        {screen.can && <Control icon={screen.on ? "window" : "full"} label={screen.on ? t.window : t.full} aria-pressed={screen.on} data-testid="queen-full" onClick={() => void toggleFullscreen()} />}
        <Control icon="menu" label={t.settings} data-testid="queen-menu" onClick={onMenu} />
      </div>
    </div>
  );
}
