import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { act, createAudioSettingsStore, createGameRuntime, createSaveGuard, createSaveSlots, otherwise, type GameRuntime, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { bindAudioPersistence, createVoiceBank, GameViewport, loadImagePacks, preloadScene, WebAudioAdapter, webStorage, type SceneAhead } from "@pointclick-engine/engine-renderer-r3f";
import { createPixelCamera, createVoicePlayer } from "@pointclick-engine/engine-renderer-r3f/advanced";

const TOWN: GameSceneConfig = {
  id: "town", label: "Town", background: "/room.png", playerSpawn: [0, 0, 10],
  ground: { minX: -15, maxX: 15, minZ: -10, maxZ: 30, y: -3 }, walls: [], interactions: [],
  hotspots: [{ id: "sign", label: "sign", position: [0, 0, 8], halfSize: [14, 8, 0.5], verbs: { look: [otherwise(act.setFlag("seen"), act.say("sign.look"))] } }],
};
const settings = createAudioSettingsStore();
export const slots = createSaveSlots(webStorage, { gameId: "demo:v1" });
export const camera = createPixelCamera({ grid: [320, 200] });
export const voices = createVoicePlayer(settings);
export const bank = () => createVoiceBank("/voices/index.json");
export const packs = () => loadImagePacks("/packs/index.json");
export const early = preloadScene;
export const ahead = (): SceneAhead => ({ scenes: [], audio: [] });

function Game() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const [port] = useState(() => new WebAudioAdapter());
  useEffect(() => {
    const off = bindAudioPersistence(settings, webStorage), created = createGameRuntime({ scenes: [TOWN], rules: [{ key: "sign.look", phrases: ["Hello"] }] }), guard = createSaveGuard(created);
    (window as unknown as { ready: () => boolean }).ready = guard.ready;
    setRuntime(created);
    return () => { off(); guard.dispose(); created.dispose(); port.dispose(); setRuntime(null); };
  }, [port]);
  return runtime ? <GameViewport runtime={runtime} initialSceneId="town" audio={{ port, settingsStore: settings, defaults: {}, items: {}, transitions: {} }} /> : null;
}
createRoot(document.getElementById("root")!).render(<Game />);
