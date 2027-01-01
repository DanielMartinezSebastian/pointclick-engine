"use client";
// The editor on its own, over an adventure that begins empty. What is made stays in this browser, and is taken away in a ZIP; a project of `npm create pointclick-game` opens that same file.
import { useCallback, useEffect, useState } from "react";
import { createGameRuntime, getI18nStore, getRandomPhrase, getSceneState, registerDictionaries, resetGameState, useInventoryStateStore, useVerbStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { GameViewport, PLACEHOLDER_CHARACTER } from "@pointclick-engine/engine-renderer-r3f";
import { useEditedGame, type StudioModule } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { BLANK, FIRST, TEXTS } from "./blank";
import styles from "./editor.module.css";

const PEOPLE = { person: PLACEHOLDER_CHARACTER };

/** What is carried. A click takes it in hand, and the next one on something uses it there. */
function Bag() {
  const items = useInventoryStateStore((s) => s.slots), held = useVerbStore((s) => s.itemId), select = useVerbStore((s) => s.select);
  return <ul className={styles.bag} aria-label="…">{items.flatMap((item) => (item ? [<li key={item.id}><button type="button" title={getRandomPhrase(item.name)} aria-label={getRandomPhrase(item.name)} aria-pressed={held === item.id} onClick={() => (held === item.id ? select(null) : select("use", item.id))}>
    {/* eslint-disable-next-line @next/next/no-img-element -- it may be a file that has just been brought */}
    <img alt="" src={item.spriteUrl} /></button></li>] : []))}</ul>;
}

export default function NewAdventure() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null), [studio, setStudio] = useState<StudioModule | null>(null), [begun, setBegun] = useState(0);
  useEffect(() => { let gone = false; void import("@pointclick-engine/engine-studio").then((module) => { if (!gone) setStudio(module); }); return () => { gone = true; }; }, []);
  useEffect(() => {
    resetGameState(); registerDictionaries(TEXTS); const languages = getI18nStore(); languages.setAvailableLocales(["es", "en"]); languages.setLocale(navigator.language.startsWith("es") ? "es" : "en");
    const created = createGameRuntime(BLANK); if (new URLSearchParams(location.search).has("test")) Object.assign(window, { newAdventure: created, newAdventureAt: () => getSceneState().playerPosition });
    if (getSceneState().sceneId) created.executeCommand({ type: "scene:set", sceneId: FIRST });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the viewport is mounted once there is a game
    setRuntime(created); return () => { created.dispose(); setRuntime(null); };
  }, [begun]);
  const spanish = typeof navigator !== "undefined" && navigator.language.startsWith("es"), begin = useCallback(() => setBegun((n) => n + 1), []);
  useEditedGame(runtime, { name: spanish ? "Aventura nueva" : "New adventure", people: [{ id: "person", label: spanish ? "Figura de prueba" : "Stand-in figure" }], moments: [{ id: "beginning", label: spanish ? "Desde el principio" : "From the beginning" }], begin, opens: "room", leave: () => window.location.assign("/") }, true);
  return <main className={styles.page} data-testid="new-adventure"><div className={styles.stage}>{runtime && studio && <GameViewport key={begun} runtime={runtime} initialSceneId={FIRST} layout="container" accessible characters={PEOPLE} studio={studio} overlay={<Bag />} />}</div></main>;
}
