"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useFrame } from "@react-three/fiber";
import { characterHeightAt, createAudioSettingsStore, createGameRuntime, resetGameState, useDialogStore, useSceneStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { createVoicePlayer, GameViewportView, useGameViewportController, type SpeechBubbleProps } from "@pointclick-engine/engine-renderer-r3f";
import { JOE, JOE_HEIGHT, NATIVE, OBJECTS, projection, QUEEN_CONTENT, QUEEN_RULES, QUEEN_START, SCALE } from "../../../demo-content/queen";
import { useMobileInputStore } from "../../store/mobileInputStore";
import own from "./queen.module.css";

const Joystick = dynamic(() => import("../../components/Joystick"), { ssr: false });
const voices = createVoicePlayer(createAudioSettingsStore());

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
  return <img alt={text} src={image.src} className={at ? own.speech : undefined} style={{ width: `${(image.w / NATIVE[0]) * 100}%`, ...(at ? { left: `${(Math.round(x) / NATIVE[0]) * 100}%`, top: `${(Math.round(y) / NATIVE[1]) * 100}%` } : {}) }} />;
}

// ── Lo que dice Joe: página a página, cada una lo que dura su voz ──
let speech: { text: string; at: [number, number] } | null = null;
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
    if (!visible || !text) return;
    const object = OBJECTS.find(({ id }) => `queen.${id}` === useDialogStore.getState().key), pages = object?.pages ?? [text];
    let stop = () => {}, over = false;
    callbacks.current.onTypingDone?.(trigger);
    const page = (i: number) => {
      if (over) return;
      if (i >= pages.length) { callbacks.current.onDismiss?.(); return; }
      setSpeech({ text: pages[i]!, at: headOf() });
      const url = object?.voices[i], next = () => page(i + 1);
      const byLength = () => { const timer = setTimeout(next, 900 + pages[i]!.length * 55); stop = () => clearTimeout(timer); };
      stop = voices.say(url ? fetch(url).then((r) => (r.ok ? r.blob() : null)) : Promise.resolve(null), { onEnd: next, onFail: byLength });
    };
    page(0);
    return () => { over = true; stop(); setSpeech(null); };
  }, [visible, text, trigger]);
  // El motor espera algo que vivir dentro de la escena.
  useFrame(() => undefined);
  return null;
}
function Speech() {
  const [now, setNow] = useState(speech);
  useEffect(() => { const update = () => setNow(speech); listeners.add(update); return () => { listeners.delete(update); }; }, []);
  return now ? <GameText text={now.text} color="#fff" at={now.at} /> : null;
}

function Viewport({ runtime }: { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime, initialSceneId: QUEEN_START });
  return <GameViewportView controller={controller} layout="container" curtainColor="#000" character={JOE} speechBubble={QueenSpeech} spriteRuntimeProps={{ getMobileInput: useMobileInputStore.getState }}
    overlay={<div hidden data-testid="queen-status" data-scene={controller.sceneId} data-speech={controller.speechVisible ? "on" : "off"} />} />;
}

/** Una sala de prueba: Joe anda, encoge al subir por las rocas y comenta lo que se pulsa. */
export default function Queen() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), [command, setCommand] = useState("");
  useEffect(() => {
    resetGameState();
    const created = createGameRuntime({ ...QUEEN_CONTENT, rules: QUEEN_RULES });
    created.executeCommand({ type: "scene:set", sceneId: QUEEN_START });
    queueMicrotask(() => setRuntime(created));
    return () => { created.dispose(); setRuntime(null); resetGameState(); };
  }, []);
  const point = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * NATIVE[0], y = ((e.clientY - r.top) / r.height) * NATIVE[1];
    const over = OBJECTS.find(({ box: [x0, y0, x1, y1] }) => x >= x0! && x < x1! && y >= y0! && y < y1!);
    setCommand(over ? `${over.exit ? "Walk to" : "Look at"} ${over.name}` : "Walk to");
  };
  return (
    <main className={own.page}>
      <div className={own.game}>
        <div className={own.room} onPointerMove={point} onPointerDownCapture={(e) => { voices.unlock(); point(e); }} onPointerLeave={() => setCommand("")} onContextMenu={(e) => e.preventDefault()}>
          {runtime && <Viewport runtime={runtime} />}
          <Speech />
        </div>
        <p className={own.command} data-testid="queen-command" aria-label={command}><GameText text={command} color="#7fd3ff" /></p>
      </div>
      <footer className={own.note}>
        <a href="/demos">← Demos</a>
        <p>Prueba de una sala. <cite>Flight of the Amazon Queen</cite> © John Passfield y Steven Stamatiadis. Versión modificada y gratuita. <a href="/assets/demos/queen/readme.txt">Licencia</a></p>
      </footer>
      <Joystick />
    </main>
  );
}
