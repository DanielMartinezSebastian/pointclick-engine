"use client";
/* eslint-disable @next/next/no-img-element -- what she carries are drawings of 16 pixels */

import { useCallback, useEffect, useRef, useState } from "react";
import { applySnapshot, captureSnapshot, createGameRuntime, createSaveGuard, createSaveSlots, getSceneState, getWorldState, registerDictionary, resetGameState, useInventoryStateStore, useSceneStore, useSpeechStore, useWorldStateStore, type GameRuntime, type GameSnapshot, type SavedGame } from "@pointclick-engine/engine-core";
import { editorAsked, useEditedGame, useStudioFromUrl } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { GameViewport, useSpokenLine, webStorage, type SpeechBubbleProps } from "@pointclick-engine/engine-renderer-r3f";
import { GameButton } from "@pointclick-engine/engine-ui";
import { CLOSE, CLOSE_UPS, CONTENT, FIRST_ROOM, ROOMS, THE_END } from "../../../demo-content/out-of-signal/content";
import { TEXTS } from "../../../demo-content/out-of-signal/texts";
import { GLITCH, LEFT, SIZES, type GlitchSettings, type Stage } from "../../components/signal/glitch";
import { createView, type SignalView } from "../../components/signal/SignalPass";
import { SignalViewport } from "../../components/signal/SignalViewport";
import { VestibuleSet } from "../../components/signal/VestibuleSet";
import { ArchiveSet } from "./ArchiveSet";
import { ControlSet } from "./ControlSet";
import styles from "./outOfSignal.module.css";

export const slots = createSaveSlots(webStorage, { gameId: "out-of-signal:v1" });
export type Saved = SavedGame<GameSnapshot>;
export type Interference = "full" | "soft" | "none";
const HOW_MUCH: Record<Interference, number> = { full: 1, soft: 0.45, none: 0 }, bringStudio = () => import("@pointclick-engine/engine-studio"), PEOPLE = [{ id: "vera", label: "Vera" }];

/** She says it at once, and it is read below: nothing is drawn beside her. */
function Spoken(props: SpeechBubbleProps) { useSpokenLine(props, { duration: (text) => 1500 + text.length * 62 }); return null; }

/** What is being said, and who says it: the viewport already tells it to a screen reader. Until she knows her name, nobody else does. */
function Subtitles() {
  const { text, visible, speaker } = useSpeechStore(), named = useWorldStateStore((s) => s.flags.reelTaken === true); if (!visible || !text) return null;
  return <p className={styles.said} data-testid="said" aria-hidden="true"><small>{TEXTS[speaker ? `who.${speaker}` : named ? "who.vera" : "who.voice"]}</small>{text}</p>;
}
function Carried({ runtime }: { runtime: GameRuntime }) {
  const items = useInventoryStateStore((s) => s.slots);
  return <ul className={styles.carried} aria-label={TEXTS["ui.inventory"]}>{items.flatMap((item) => (item ? [<li key={item.id}><button type="button" title={TEXTS[item.id]} onClick={() => runtime.executeCommand({ type: "inventory:interact", itemId: item.id, verb: "look" })}><img src={item.spriteUrl} alt={TEXTS[item.id]} /></button></li>] : []))}</ul>;
}
function Rooms() {
  const room = useSceneStore((s) => s.sceneId), flags = useWorldStateStore((s) => s.flags);
  if (room === "archive") return <ArchiveSet />; if (room === "control") return <ControlSet />;
  return <VestibuleSet powered={flags.emergencyOn === true} unlocked={flags.emergencyOn === true} keyThere={flags.archiveKeyTaken !== true} off={flags.signalStopped === true} open={flags.exitOpen === true} />;
}

interface GameProps { start: Saved | null; paused: boolean; names: boolean; onNames: () => void; textScale: number; interference: Interference; director: boolean; still: boolean; onMenu: () => void; onEnd: () => void }

export default function Game({ start, paused, names, onNames, textScale, interference, director, still, onMenu, onEnd }: GameProps) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), [seen, setSeen] = useState(false), [closer, setCloser] = useState(1), view = useRef<SignalView>(createView()), settings = useRef<GlitchSettings>(GLITCH), ended = useRef(onEnd), editing = editorAsked(location.search);
  const roomId = useSceneStore((s) => s.sceneId), room = ROOMS[roomId] ?? ROOMS[FIRST_ROOM]!, stage = useWorldStateStore((s): Stage => (s.flags.signalStopped ? "vera" : s.flags.reelTaken ? "memory" : "shadow"));
  useEffect(() => { ended.current = onEnd; }, [onEnd]);

  useEffect(() => {
    resetGameState(); registerDictionary("es", Object.fromEntries(Object.entries(TEXTS).map(([key, text]) => [key, { phrases: [text] }])));
    const created = createGameRuntime(CONTENT); created.executeCommand({ type: "i18n:setLocale", locale: "es" });
    if (!start || !applySnapshot(start.snapshot)) created.executeCommand({ type: "scene:set", sceneId: FIRST_ROOM });
    // It is saved after everything that happens, but never half-way through something, nor once it is over.
    const guard = createSaveGuard(created), since = performance.now(); let over = false;
    const save = () => { if (guard.ready() && !over && !editing) slots.save("auto", captureSnapshot(), { name: "", savedAt: Date.now(), playedMs: (start?.info.playedMs ?? 0) + performance.now() - since }); };
    const offs = [...(["script:finished", "scene:changed", "player:walkCompleted"] as const).map((type) => created.on(type, () => queueMicrotask(save))), created.on("custom", ({ name, payload }) => { if (name === THE_END) { over = true; queueMicrotask(() => ended.current()); } else if (name === CLOSE) { const what = CLOSE_UPS[String(payload)]; if (what) view.current.close = { ...what }; } })];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the viewport only mounts with the runtime created
    setRuntime(created);
    // For the browser tests.
    Object.assign(window, { signal: { at: () => getSceneState().playerPosition, room: () => getSceneState().sceneId, flags: () => getWorldState().flags, seen: () => ({ ...view.current.seen, size: view.current.size, close: view.current.close !== null }), use: (hotspotId: string) => created.executeCommand({ type: "hotspot:interact", verb: "use", hotspotId }) } });
    return () => { offs.forEach((off) => off()); guard.dispose(); created.dispose(); setRuntime(null); resetGameState(); };
    // A game is fixed when it starts: another one is another <Game key>.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nobody speaks until the room can be seen.
  useEffect(() => { const late = setTimeout(() => setSeen(true), 6000); return () => clearTimeout(late); }, []);
  useEffect(() => { if (paused || !seen) runtime?.pause(); else runtime?.resume(); }, [runtime, paused, seen]);
  useEffect(() => { const much = HOW_MUCH[interference]; settings.current = { ...GLITCH, stage, still, size: Math.min(SIZES[1], Math.max(SIZES[0], room.size * closer)), trail: GLITCH.trail * much, body: GLITCH.body * much, contagion: GLITCH.contagion * much }; }, [stage, still, closer, room, interference]);
  useEffect(() => { view.current.director = director; }, [director]);
  // Going closer by hand while something is seen whole is leaving it.
  const zoom = useCallback((times: number) => { if (times < 1) view.current.close = null; setCloser((now) => Math.min(3, Math.max(0.4, now * times))); }, []);

  const studio = useStudioFromUrl(bringStudio); useEditedGame(runtime, { name: "Fuera de señal", people: PEOPLE });
  if (!runtime) return null;
  const common = { initialSceneId: FIRST_ROOM, accessible: true, revealHotspots: names, textScale, speechBubble: Spoken, onSceneReady: () => setSeen(true) };
  // The editor looks at the room as it is, with its own camera.
  if (editing) return <GameViewport {...common} runtime={runtime} studio={studio} layout="fullscreen"><Rooms /></GameViewport>;
  return <div className={styles.game} style={{ fontSize: `${textScale}em` }} data-left={LEFT[stage]}>
    <SignalViewport {...common} runtime={runtime} room={room} settingsRef={settings} viewRef={view} onZoom={zoom}><Rooms /></SignalViewport>
    <Subtitles />
    <div className={styles.bar}><Carried runtime={runtime} /><span><GameButton icon="names" label={TEXTS["ui.names"]!} aria-pressed={names} onClick={onNames} /><GameButton icon="menu" label={TEXTS["ui.menu"]!} onClick={onMenu} /></span></div>
  </div>;
}
