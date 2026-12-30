// The game on screen: the engine's viewport, the inventory, the pointer and the button that opens the menu.
import { useEffect, useState } from "react";
import {
  act, applySnapshot, captureSnapshot, createGameRuntime, createSaveGuard, createSaveSlots, registerDictionary, resetGameState, useInventoryStateStore, useVerbStore,
  type GameRuntime, type GameSnapshot, type SavedGame,
} from "@pointclick-engine/engine-core";
import { GameViewport, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { NARA, NEIGHBOURS } from "./game/characters";
import { CONTENT, FIRST_SCENE, THE_END } from "./game/content";
import { withEightVerbs } from "./game/eightVerbs";
import { LANGUAGES, text, TEXTS } from "./game/texts";
import { audioPort, settings, voice } from "./settings";
import { PlainClick, VerbBar } from "./VerbBar";

/** One slot, saved by itself. `slots.list()` gives you numbered ones for a load menu. */
export const slots = createSaveSlots(webStorage, { gameId: "my-adventure:v1" });
export type Saved = SavedGame<GameSnapshot>;

const AUDIO_SILENT = { defaults: {}, items: {}, transitions: {} };

function Inventory({ runtime, language }: { runtime: GameRuntime; language: string }) {
  const items = useInventoryStateStore((s) => s.slots), held = useVerbStore((s) => s.itemId), verb = useVerbStore((s) => s.selected), select = useVerbStore((s) => s.select);
  const click = (id: string) => {
    // The first click takes it in hand, and the next one on something uses it there: on a thing of the room, or on another item, to join them.
    if (held === null && (verb === null || verb === "use" || verb === "give")) return select(verb ?? "use", id);
    select(null);
    runtime.executeCommand(held === null || held === id ? { type: "inventory:interact", itemId: id, verb: held === null && verb ? verb : "look" } : { type: "inventory:combine", itemId: held, withItemId: id });
  };
  return (
    <ul className="inventory" aria-label={text("ui.inventory", language)}>
      {items.flatMap((item) => (item ? [
        <li key={item.id}>
          <button type="button" title={text(item.name, language)} aria-pressed={held === item.id} onClick={() => click(item.id)}><img alt={text(item.name, language)} src={item.spriteUrl} /></button>
        </li>,
      ] : []))}
    </ul>
  );
}

interface GameProps { start: Saved | null; paused: boolean; names: boolean; textScale: number; language: string; eightVerbs: boolean; onMenu: () => void; onEnd: () => void }

export function Game({ start, paused, names, textScale, language, eightVerbs, onMenu, onEnd }: GameProps) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), [seen, setSeen] = useState(false);

  useEffect(() => {
    resetGameState();
    LANGUAGES.forEach(({ id }, i) => registerDictionary(id, Object.fromEntries(Object.entries(TEXTS).map(([key, both]) => [key, { phrases: [both[i]] }]))));
    const created = createGameRuntime(eightVerbs ? withEightVerbs(CONTENT) : CONTENT);
    created.executeCommand({ type: "i18n:setLocale", locale: language });
    if (!start || !applySnapshot(start.snapshot)) created.executeCommand({ type: "scene:set", sceneId: FIRST_SCENE });

    // Saves after everything that happens, but never half-way through a scene. Once finished, "Continue" goes back to just before the end.
    const guard = createSaveGuard(created), since = performance.now();
    let over = false;
    const save = () => { if (guard.ready() && !over) slots.save("auto", captureSnapshot(), { name: "", savedAt: Date.now(), playedMs: (start?.info.playedMs ?? 0) + performance.now() - since }); };
    const offs = [
      ...(["script:finished", "scene:changed", "player:walkCompleted"] as const).map((type) => created.on(type, () => queueMicrotask(save))),
      created.on("custom", ({ name }) => { if (name === THE_END) { over = true; queueMicrotask(onEnd); } }),
      created.on("item:combineFailed", () => created.executeCommand({ type: "script:run", script: [act.say("cant.combine")] })),
    ];

    setRuntime(created);
    return () => { offs.forEach((off) => off()); guard.dispose(); created.dispose(); setRuntime(null); };
    // A game is fixed when it starts: another one is another <Game key>.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nobody speaks until the first room can be seen (or six seconds, if its picture does not come).
  useEffect(() => { const late = setTimeout(() => setSeen(true), 6000); return () => clearTimeout(late); }, []);
  useEffect(() => { if (paused || !seen) runtime?.pause(); else runtime?.resume(); }, [runtime, paused, seen]);
  useEffect(() => { runtime?.executeCommand({ type: "i18n:setLocale", locale: language }); }, [runtime, language]);

  if (!runtime) return null;
  return (
    <GameViewport
      runtime={runtime} initialSceneId={FIRST_SCENE} character={NARA} characters={NEIGHBOURS} verbMenu={eightVerbs ? PlainClick : undefined} accessible revealHotspots={names} textScale={textScale} voice={voice} onBackgroundReady={() => setSeen(true)}
      audio={{ port: audioPort, settingsStore: settings.volumes, ...AUDIO_SILENT }}
      overlay={<>{eightVerbs && <VerbBar language={language} />}<Inventory runtime={runtime} language={language} /><button type="button" className="menu-button" onClick={onMenu}>{text("ui.menu", language)}</button></>}
    />
  );
}
