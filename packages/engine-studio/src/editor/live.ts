// Puts the changes in the game that is running, without beginning it again: the room that is seen, and what will be read later (other rooms, items, dialogues and texts).
import { getGameRuntime, getI18nStore, getPlacedItemsState, registerDictionary, registerItem, registerScene, useInputLockStore, useSceneStore, useVerbStore, type GameRuntime, type GameSceneConfig, type Script } from "@pointclick-engine/engine-core";
import { getCharacterState, getConditionContext, getDictionary, registerDialogue, resolveInitialItems, toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { done, failed, type Result } from "../result";
import { applied, playable, readAt, type ContentTree, type Edits } from "./content";

type Phrases = NonNullable<ReturnType<typeof getDictionary>>;
export interface Live {
  /** What was written in the game that is running; `null`, there is none. */
  written(): ContentTree | null;
  /** The game as it is with those changes. */
  now(edits: Edits): ContentTree | null;
  show(edits: Edits): void;
}

export function createLive(): Live {
  let runtime: GameRuntime | null = null, written: ContentTree | null = null, shown: ContentTree | null = null; const phrases: Record<string, Phrases> = {};
  function take(): ContentTree | null {
    const now = getGameRuntime(); if (!now) return null; if (now === runtime && written) return written;
    // Another game: it brings its rooms as they were written. The texts are those of the page, and are only looked at once.
    if (!written) for (const locale of getI18nStore().getState().availableLocales) phrases[locale] = { ...getDictionary(locale) };
    runtime = now; const texts = Object.fromEntries(Object.entries(phrases).map(([locale, all]) => [locale, Object.fromEntries(Object.entries(all).map(([key, entry]) => [key, entry.phrases[0] ?? ""]))]));
    written = { scenes: now.getScenes(), items: now.getItems(), dialogues: now.getDialogues(), characters: now.getCharacters(), texts, verbs: useVerbStore.getState().verbs, players: now.getPlayers() } as unknown as ContentTree; shown = null; return written;
  }
  return {
    written: take,
    now: (edits) => { const from = take(); return from && applied(from, edits); },
    show(edits) {
      const from = take(); if (!from) return; const next = applied(from, edits), before = shown ?? from, { sceneId, scene } = useSceneStore.getState();
      const others = <T,>(now: Record<string, T>, was: Record<string, T>) => Object.keys(now).filter((id) => now[id] !== was[id]);
      for (const id of others(next.scenes, before.scenes)) registerScene(next.scenes[id] as never);
      for (const id of others(next.items, before.items)) registerItem(next.items[id] as never);
      for (const id of others(next.dialogues, before.dialogues)) registerDialogue(next.dialogues[id] as never);
      if (next.characters !== before.characters) getCharacterState().setCharacters((next.characters ?? {}) as never);
      for (const locale of Object.keys(next.texts)) { const now = next.texts[locale]!, was = before.texts[locale] ?? {}, keys = others(now, was); if (keys.length) registerDictionary(locale, Object.fromEntries(keys.map((key) => [key, now[key] === from.texts[locale]?.[key] ? phrases[locale]![key]! : { phrases: [now[key]!] }]))); }
      // The room that is seen may have come straight from what was written (a game that begins, or that is loaded).
      // One that is no longer there cannot be looked at.
      if (sceneId && !next.scenes[sceneId] && before.scenes[sceneId]) { const first = Object.keys(next.scenes)[0]; if (first) runtime?.executeCommand({ type: "scene:set", sceneId: first }); shown = next; return; }
      lay(before.scenes[sceneId], next.scenes[sceneId]);
      const room = next.scenes[sceneId]; if (room && (room !== before.scenes[sceneId] || (shown === null && room !== from.scenes[sceneId]))) /* Whoever has walked says again where they are: their boxes are those that were written. */ useSceneStore.setState({ scene: { ...scene, ...toRuntimeScene(room as never) }, npcPositions: {} });
      shown = next;
    },
  };
}

type Placed = NonNullable<GameSceneConfig["initialItems"]>;
/** The objects that a room has from the start were put in it when it was entered: those that are new, that move or that go are put in their place. What has been taken stays taken. */
function lay(before: unknown, next: unknown): void {
  const of = (room: unknown) => ((room as GameSceneConfig | undefined)?.initialItems ?? []) as Placed, was = of(before), now = of(next); if (was === now || !next) return;
  const { id } = next as GameSceneConfig, state = getPlacedItemsState(), old = new Map(was.map(({ item }) => [item.id, item])), wanted = new Map((resolveInitialItems(id, now, { ...getConditionContext(), sceneId: id }) ?? []).map((item) => [item.id, item]));
  const kept = state.items.flatMap((item) => { if (item.sceneId !== id || !old.has(item.id)) return [item]; const other = wanted.get(item.id); return other ? [{ ...item, ...other, sceneId: id }] : []; });
  state.setItems([...kept, ...[...wanted.values()].filter((item) => !old.has(item.id) && !kept.some((one) => one.id === item.id && one.sceneId === id))]);
}

/** After stopping a script half-way, nobody is left without being able to move. */
export function stopScripts(): void { const runtime = getGameRuntime(); runtime?.executeCommand({ type: "script:cancelAll" }); runtime?.executeCommand({ type: "dialog:dismiss" }); runtime?.executeCommand({ type: "dialogue:end" }); useInputLockStore.setState({ inputLocked: false }); }

/** Plays what is written at a path: a script, or the first of some branches that has orders (`branch`, another one). Whether its condition holds does not matter: it is to be seen. */
export function playAt(tree: ContentTree, path: string, branch = 0): Result<{ orders: number }> {
  const runtime = getGameRuntime(), value = readAt(tree, path); if (!runtime) return failed("no-game", "There is no game under way.");
  if (!playable(value)) return failed("not-playable", `There is no script at "${path}".`, "For example: `scenes/<room>/onEnter`, `scenes/<room>/hotspots/<thing>/verbs/use/0/do`.");
  const list = value as { do?: Script }[], script = (Array.isArray(list[0]?.do) ? list[branch]?.do : list) as Script | undefined; if (!script?.length) return failed("not-playable", `There is no branch ${branch} at "${path}".`, `It has ${list.length}.`);
  stopScripts(); runtime.runScript(script, { interrupt: true }); return done({ orders: script.length });
}
/** Starts a dialogue, from any of its nodes. */
export function playDialogue(tree: ContentTree, id: string, node?: string): Result<{ node: string }> {
  const runtime = getGameRuntime(), dialogue = tree.dialogues[id] as { start: string; nodes: { id: string }[] } | undefined; if (!runtime) return failed("no-game", "There is no game under way.");
  if (!dialogue) return failed("no-such-dialogue", `There is no dialogue "${id}".`, `There are: ${Object.keys(tree.dialogues).join(", ")}.`);
  if (node !== undefined && !dialogue.nodes.some((one) => one.id === node)) return failed("no-such-node", `"${id}" has no node "${node}".`, `It has: ${dialogue.nodes.map((one) => one.id).join(", ")}.`);
  stopScripts();
  // It is asked for in its place, and the one that was written comes back when it ends.
  if (node !== undefined) { registerDialogue({ ...dialogue, id, start: node } as never); const off = runtime.on("dialogue:ended", () => { off(); registerDialogue(dialogue as never); }); }
  runtime.executeCommand({ type: "dialogue:start", dialogueId: id }); return done({ node: node ?? dialogue.start });
}
/** Every flag that the game knows of, from what is written. */
export function flagsOf(tree: ContentTree): string[] {
  const out = new Set<string>(), look = (value: unknown): void => { if (Array.isArray(value)) value.forEach(look); else if (typeof value === "object" && value !== null) for (const [key, one] of Object.entries(value)) { if (["flag", "setFlag", "waitForFlag", "addFlag", "setRandom"].includes(key) && typeof one === "string") out.add(one); else look(one); } };
  look([tree.scenes, tree.items, tree.dialogues]); return [...out].sort();
}
