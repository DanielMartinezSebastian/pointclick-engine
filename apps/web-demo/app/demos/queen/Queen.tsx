"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useFrame } from "@react-three/fiber";
import { characterHeightAt, createAudioSettingsStore, createGameRuntime, resetGameState, useSceneStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { createVoiceBank, createVoicePlayer, GameViewportView, useGameViewportController, type SpeechBubbleProps } from "@pointclick-engine/engine-renderer-r3f";
import { JOE, JOE_HEIGHT, nameOf, NATIVE, projection, QUEEN_CONTENT, SCALE, sceneOf, VOICES } from "../../../demo-content/queen";
import { createDirector, type Director, type Line } from "../../../demo-content/queen/director";
import type { Option } from "../../../demo-content/queen/logic/talk";
import { bits, TEXTS, VERB, type QueenVerb } from "../../../demo-content/queen/logic/world";
import START from "../../../demo-content/queen/start.json";
import own from "./queen.module.css";

const voices = createVoicePlayer(createAudioSettingsStore());
const VOICE_ID = new Map(VOICES.map((name, i) => [name, i]));
let bank: ReturnType<typeof createVoiceBank> | null = null;
const recording = async (name: string) => { const id = VOICE_ID.get(name); if (id === undefined) return null; bank ??= createVoiceBank("/assets/demos/queen/voice/index.json"); await bank.ready; return bank.line(id); };

// ── La letra del juego: 8x8, una fila por byte, con borde negro ──
interface Font { glyphs: number[][]; widths: number[] }
let font: Promise<Font> | null = null;
const loadFont = () => (font ??= fetch("/assets/demos/queen/font.json").then((r) => r.json() as Promise<Font>));
function textImage({ glyphs, widths }: Font, text: string, color: string, max = 300) {
  const lines: string[] = [];
  const width = (line: string) => [...line].reduce((sum, ch) => sum + (widths[ch.charCodeAt(0)] ?? 8), 0);
  for (const word of text.split(" ")) { const next = lines.length ? `${lines.at(-1)} ${word}` : word; if (lines.length && width(next) <= max) lines[lines.length - 1] = next; else lines.push(word); }
  const w = Math.max(...lines.map(width)) + 2, h = lines.length * 9 + 2, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!;
  canvas.width = w; canvas.height = h;
  for (const [dx, dy, fill] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 0]].map(([x, y]) => [x!, y!, x || y ? "#000" : color] as const)) {
    ctx.fillStyle = fill;
    lines.forEach((line, row) => {
      let x = 1 + ((w - 2 - width(line)) >> 1);
      for (const ch of line) { const code = ch.charCodeAt(0); glyphs[code]?.forEach((bits, y) => { for (let i = 0; i < 8; i++) if (bits & (0x80 >> i)) ctx.fillRect(x + i + dx, 1 + row * 9 + y + dy, 1, 1); }); x += widths[code] ?? 8; }
    });
  }
  return { src: canvas.toDataURL(), w, h };
}
function GameText({ text, color, at }: { text: string; color: string; at?: [number, number] }) {
  const [letters, setLetters] = useState<Font | null>(null);
  useEffect(() => { void loadFont().then(setLetters); }, []);
  const image = useMemo(() => (letters && text ? textImage(letters, text, color) : null), [letters, text, color]);
  if (!image) return null;
  const x = at ? Math.min(Math.max(0, at[0] - image.w / 2), NATIVE[0] - image.w) : 0, y = at ? Math.max(0, at[1] - image.h - 2) : 0;
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={text} src={image.src} className={at ? own.speech : undefined} style={{ width: `calc(var(--px) * ${image.w})`, ...(at ? { left: `${(Math.round(x) / NATIVE[0]) * 100}%`, top: `${(Math.round(y) / NATIVE[1]) * 100}%` } : {}) }} />;
}

// ── Lo que se dice: página a página, cada una lo que dura su voz ──
const JOE_INK = "#ffff30";
let line: Line | null = null, skipPage: (() => void) | null = null;
let speech: { text: string; at: [number, number]; ink: string } | null = null;
const listeners = new Set<() => void>();
const setSpeech = (next: typeof speech) => { speech = next; listeners.forEach((l) => l()); };
const headOf = (): [number, number] => {
  const { scene, playerPosition } = useSceneStore.getState(), [x, y] = projection.worldToPixel(playerPosition);
  const height = scene.depthScale ? (characterHeightAt(scene.depthScale, playerPosition[2]) * projection.cos) / projection.unit / SCALE[1] : JOE_HEIGHT;
  return [x / SCALE[0], y / SCALE[1] - height];
};
function QueenSpeech({ text, visible, trigger, onDismiss, onTypingDone }: SpeechBubbleProps) {
  const callbacks = useRef({ onDismiss, onTypingDone });
  useEffect(() => { callbacks.current = { onDismiss, onTypingDone }; }, [onDismiss, onTypingDone]);
  useEffect(() => {
    if (!visible || !text || !line) return;
    const { pages, who } = line;
    let stop = () => {}, over = false;
    callbacks.current.onTypingDone?.(trigger);
    const page = (i: number) => {
      if (over) return;
      if (i >= pages.length) { skipPage = null; callbacks.current.onDismiss?.(); return; }
      const { text: words, voice } = pages[i]!;
      setSpeech({ text: words, at: who ? [who.head[0]!, who.head[1]!] : headOf(), ink: who?.ink ?? JOE_INK });
      const next = () => page(i + 1), byLength = () => { const timer = setTimeout(next, 900 + words.length * 55); stop = () => clearTimeout(timer); };
      stop = voices.say(recording(voice), { onEnd: next, onFail: byLength });
      skipPage = () => { stop(); next(); };
    };
    page(0);
    return () => { over = true; skipPage = null; stop(); setSpeech(null); };
  }, [visible, text, trigger]);
  // El motor espera algo que vivir dentro de la escena.
  useFrame(() => undefined);
  return null;
}
function Speech() {
  const [now, setNow] = useState(speech);
  useEffect(() => { const update = () => setNow(speech); listeners.add(update); return () => { listeners.delete(update); }; }, []);
  return now ? <GameText text={now.text} color={now.ink} at={now.at} /> : null;
}

function Viewport({ runtime }: { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime, initialSceneId: FIRST });
  return <GameViewportView controller={controller} layout="container" curtainColor="#000" character={JOE} speechBubble={QueenSpeech}
    overlay={<div hidden data-testid="queen-status" data-scene={controller.sceneId} data-speech={controller.speechVisible ? "on" : "off"} />} />;
}

// ── El juego: lo que se señala, la orden que se está montando y el panel ──
const FIRST = sceneOf((START as [string, number][]).find(([key]) => key === "q.room")![1]);
const PANEL: QueenVerb[] = [VERB.OPEN, VERB.CLOSE, VERB.MOVE, VERB.GIVE, VERB.USE, VERB.PICK_UP, VERB.TALK, VERB.LOOK];
/** El verbo elegido y, con «usar» y «dar», lo primero que se ha señalado. */
interface Order { verb: QueenVerb; first: number }
const NOTHING: Order = { verb: VERB.NONE, first: 0 };
const verbName = (verb: QueenVerb) => { const name = TEXTS.verbs[verb - 1]!; return name[0]!.toUpperCase() + name.slice(1); };
const WITH = 11, TO = 12;

/** La selva: ocho salas con las órdenes, los objetos y las conversaciones del juego. */
export default function Queen() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), [director, setDirector] = useState<Director | null>(null);
  const [order, setOrder] = useState(NOTHING), [over, setOver] = useState(0), [question, setQuestion] = useState<{ options: Option[]; answer: (index: number) => void } | null>(null);
  const [, refresh] = useState(0);
  useEffect(() => {
    resetGameState();
    const created = createGameRuntime(QUEEN_CONTENT);
    const directing = createDirector(created, {
      line: (next) => { line = next; }, changed: () => refresh((n) => n + 1),
      choose: (options) => new Promise((answer) => setQuestion({ options, answer: (index) => { setQuestion(null); answer(index); } })),
    });
    void directing.begin();
    queueMicrotask(() => { setRuntime(created); setDirector(directing); });
    return () => { created.dispose(); setRuntime(null); setDirector(null); setQuestion(null); resetGameState(); };
  }, []);

  const world = director?.world, label = (n: number) => (!world || !n ? "" : nameOf(n > 0 ? world.get(n, "name") : world.item(-n, "name")));
  /** Señala algo: completa la orden, o hace lo de siempre con ello. */
  const pick = (n: number) => {
    if (!director || !world) return;
    voices.unlock();
    const verb = order.verb || director.defaultVerb(n), state = n > 0 ? world.get(n, "state") : world.item(-n, "state");
    if (!order.first && (verb === VERB.GIVE || (verb === VERB.USE && bits.needsOther(state) && !(n > 0 && world.get(n, "entry"))))) { setOrder({ verb, first: n }); return; }
    setOrder(NOTHING);
    if (verb === VERB.WALK && director.leavesDemo(n)) return;
    void (order.first ? director.do(verb, order.first, n) : director.do(verb, n));
  };
  const pixel = (e: PointerEvent<HTMLElement>): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * NATIVE[0], ((e.clientY - r.top) / r.height) * NATIVE[1]]; };
  const press = (e: PointerEvent<HTMLElement>) => {
    if (!director) return;
    voices.unlock();
    if (skipPage) { skipPage(); return; }
    const [x, y] = pixel(e), n = director.under(x, y);
    setOver(n);
    if (n) pick(n); else { setOrder(NOTHING); void director.walkTo(Math.round(x), Math.round(y)); }
  };

  const verb = order.verb || (over && director ? director.defaultVerb(over) : VERB.WALK), left = over > 0 && director?.leavesDemo(over) && verb === VERB.WALK;
  const command = [verbName(verb), ...(order.first ? [label(order.first), TEXTS.verbs[(order.verb === VERB.GIVE ? TO : WITH) - 1]] : []), over && over !== order.first ? label(over) : "", left ? "(not in this demo)" : ""].filter(Boolean).join(" ");
  return (
    <main className={own.page}>
      <div className={own.game}>
        <div className={own.room}>
          {runtime && <Viewport runtime={runtime} />}
          <Speech />
          <div className={own.touch} data-testid="queen-room" onPointerMove={(e) => setOver(director?.under(...pixel(e)) ?? 0)} onPointerDown={press} onPointerLeave={() => setOver(0)} />
        </div>
        <p className={own.command} data-testid="queen-command" aria-label={command}><GameText text={command} color="#7fd3ff" /></p>
        {question ? (
          <ul className={own.answers} data-testid="queen-answers">{question.options.map(({ index, text }) => { const words = text.split("*")[0]!; return <li key={index}><button type="button" aria-label={words} onClick={() => question.answer(index)}><GameText text={words} color="#ffff30" /></button></li>; })}</ul>
        ) : (
          <div className={own.panel}>
            <div className={own.verbs}>{PANEL.map((v) => <button key={v} type="button" aria-label={verbName(v)} aria-pressed={order.verb === v} onClick={() => setOrder({ verb: v, first: 0 })}><GameText text={verbName(v)} color={order.verb === v ? "#ffffff" : "#8fb58a"} /></button>)}</div>
            <div className={own.items} data-testid="queen-items">{world?.inventory().map((n) => <button key={n} type="button" aria-label={label(-n)} onPointerEnter={() => setOver(-n)} onPointerLeave={() => setOver(0)} onClick={() => pick(-n)}><GameText text={label(-n)} color={order.first === -n ? "#ffffff" : "#d9b36c"} /></button>)}</div>
          </div>
        )}
      </div>
      <footer className={own.note}>
        <a href="/demos">← Demos</a>
        <p>La selva, en inglés. <cite>Flight of the Amazon Queen</cite> © John Passfield y Steven Stamatiadis. Versión modificada y gratuita. <a href="/assets/demos/queen/readme.txt">Licencia</a></p>
      </footer>
    </main>
  );
}
