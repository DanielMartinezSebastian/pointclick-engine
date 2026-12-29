"use client";
import { useEffect, useState } from "react";
import { createGameRuntime, registerDictionary, resetGameState, useInventoryStateStore, useVerbStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { GameViewport } from "@pointclick-engine/engine-renderer-r3f";
import { CONTENT, FIRST_SCENE, TEXTS } from "./game";
import styles from "./live.module.css";

function Inventory() {
  const items = useInventoryStateStore((s) => s.slots), held = useVerbStore((s) => s.itemId), select = useVerbStore((s) => s.select);
  return (
    <ul className={styles.items} aria-label="Inventory">
      {items.flatMap((item) => (item ? [<li key={item.id}><button type="button" title={item.name} aria-pressed={held === item.id} onClick={() => (held === item.id ? select(null) : select("use", item.id))}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt={item.name} src={item.spriteUrl} />
      </button></li>] : []))}
    </ul>
  );
}

export default function Duck() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  useEffect(() => {
    resetGameState();
    registerDictionary("en", Object.fromEntries(Object.entries(TEXTS).map(([key, text]) => [key, { phrases: [text] }])));
    const created = createGameRuntime(CONTENT);
    queueMicrotask(() => setRuntime(created));
    return () => { created.dispose(); setRuntime(null); resetGameState(); };
  }, []);
  return runtime && <GameViewport runtime={runtime} initialSceneId={FIRST_SCENE} layout="container" textScale={2.2} accessible overlay={<Inventory />} />;
}
