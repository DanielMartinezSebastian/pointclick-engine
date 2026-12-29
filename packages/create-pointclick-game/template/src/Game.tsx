// The game on screen: the engine's viewport, the inventory and the button that opens the menu.
import { useEffect, useState } from "react";
import {
  applySnapshot, captureSnapshot, createGameRuntime, createSaveGuard, createSaveSlots, registerDictionary, resetGameState, useInventoryStateStore, useVerbStore,
  type GameRuntime, type GameSnapshot, type SavedGame,
} from "@pointclick-engine/engine-core";
import { GameViewport, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import { CONTENT, FIRST_SCENE, TEXTS } from "./game/content";
import { audioPort, settings, voice } from "./settings";

/** One slot, saved by itself. `slots.list()` gives you numbered ones for a load menu. */
export const slots = createSaveSlots(webStorage, { gameId: "my-adventure:v1" });
export type Saved = SavedGame<GameSnapshot>;

const AUDIO_SILENT = { defaults: {}, items: {}, transitions: {} };

function Inventory() {
  const items = useInventoryStateStore((s) => s.slots), held = useVerbStore((s) => s.itemId), select = useVerbStore((s) => s.select);
  return (
    <ul className="inventory" aria-label="Inventory">
      {items.flatMap((item) => (item ? [
        <li key={item.id}>
          {/* With an item in hand, the next click on something uses it there. */}
          <button type="button" title={item.name} aria-pressed={held === item.id} onClick={() => (held === item.id ? select(null) : select("use", item.id))}>
            <img alt={item.name} src={item.spriteUrl} />
          </button>
        </li>,
      ] : []))}
    </ul>
  );
}

export function Game({ start, paused, names, textScale, onMenu }: { start: Saved | null; paused: boolean; names: boolean; textScale: number; onMenu: () => void }) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);

  useEffect(() => {
    resetGameState();
    registerDictionary("en", Object.fromEntries(Object.entries(TEXTS).map(([key, text]) => [key, { phrases: [text] }])));
    const created = createGameRuntime(CONTENT);
    if (!start || !applySnapshot(start.snapshot)) created.executeCommand({ type: "scene:set", sceneId: FIRST_SCENE });

    // Saves after everything that happens, but never half-way through a scene.
    const guard = createSaveGuard(created), since = performance.now();
    const save = () => { if (guard.ready()) slots.save("auto", captureSnapshot(), { name: "", savedAt: Date.now(), playedMs: (start?.info.playedMs ?? 0) + performance.now() - since }); };
    const offs = (["script:finished", "scene:changed", "player:walkCompleted"] as const).map((type) => created.on(type, () => queueMicrotask(save)));

    setRuntime(created);
    return () => { offs.forEach((off) => off()); guard.dispose(); created.dispose(); setRuntime(null); };
    // A game is fixed when it starts: another one is another <Game key>.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (paused) runtime?.pause(); else runtime?.resume(); }, [runtime, paused]);

  if (!runtime) return null;
  return (
    <GameViewport
      runtime={runtime} initialSceneId={FIRST_SCENE} accessible revealHotspots={names} textScale={textScale} voice={voice} audio={{ port: audioPort, settingsStore: settings.volumes, ...AUDIO_SILENT }}
      overlay={<><Inventory /><button type="button" className="menu-button" onClick={onMenu}>Menu</button></>}
    />
  );
}
