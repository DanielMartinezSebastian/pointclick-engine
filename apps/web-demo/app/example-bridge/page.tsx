"use client";

import { useEffect, useState } from "react";
import {
  createGameRuntime,
  type GameRuntime,
} from "../lib/engine/publicApi";
import { DEMO_RUNTIME_CONFIG } from "../lib/engine/runtime/demoViewportOptions";
import GameTouchCanvas from "../components/GameTouchCanvas";
import HtmlBridgePanel from "./HtmlBridgePanel";

/**
 * Example page for the two-way API.
 *
 * The panel on the right (pure HTML) sends commands to the runtime and listens to events of the game without knowing React Three Fiber or the inner
 * store.
 *
 * Run: `npm run dev` → http://localhost:3000/example-bridge
 */
export default function ExampleBridgePage() {
  // The same pattern as app/page.tsx: the canvas is mounted once the runtime exists, so that it gets the events from the first scene:changed.
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);

  useEffect(() => {
    const created = createGameRuntime(DEMO_RUNTIME_CONFIG);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publishes the external runtime handle so children mount only once it exists
    setRuntime(created);

    return () => {
      created.dispose();
      setRuntime(null);
    };
  }, []);

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 340px",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      <div style={{ position: "relative" }}>
        {runtime ? <GameTouchCanvas runtime={runtime} /> : null}
      </div>
      <HtmlBridgePanel />
    </div>
  );
}
