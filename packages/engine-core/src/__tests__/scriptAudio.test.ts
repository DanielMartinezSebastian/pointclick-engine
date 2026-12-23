import { expect, test } from "vitest";
import { act, createGameRuntime, type GameEvent } from "../index";

test("act.playSfx emite un evento reproducible con categoría por defecto", async () => {
  const runtime = createGameRuntime({ validate: false });
  const events: GameEvent[] = [];
  runtime.on("audio:sfxRequested", (e) => events.push(e));
  try {
    await runtime.runScript([act.playSfx("/weld.wav")]).done;
    expect(events).toEqual([{ type: "audio:sfxRequested", soundUrl: "/weld.wav", category: "sfx" }]);
    runtime.executeCommand({ type: "audio:playSfx", soundUrl: "/fall.wav", category: "ui", volume: 0 });
    expect(events[1]).toEqual({ type: "audio:sfxRequested", soundUrl: "/fall.wav", category: "ui", volume: 0 });
  } finally { runtime.dispose(); }
});
