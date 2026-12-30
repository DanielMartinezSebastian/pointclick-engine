// The same game with the eight verbs of the classics. Not another adventure: only more ways to ask for what `content.ts` already does.
// If you do not want them, delete this file and `VerbBar.tsx`, and what uses them in `Game.tsx` and `main.tsx`.
import { act, cond, otherwise, type Branch, type GameContent, type GameSceneHotspot, type GameSceneNpc, type GameVerb, type Verb } from "@pointclick-engine/engine-core";

export const EIGHT_VERBS: GameVerb[] = ["look", "use", "talk", "take", "open", "close", "give", "push"]
  .map((id) => ({ id, label: `verb.${id}`, fallback: [otherwise(act.say(`cant.${id}`))] }));

const say = (key: string): Branch[] => [otherwise(act.say(key))];
/** Verbs that do the same as `use` on a thing. */
const LIKE_USE: Record<string, Verb[]> = { hook: ["take"], bench: ["take"], "to-workshop": ["open"], "to-courtyard": ["open"] };
/** What only has an answer with these verbs. */
const ONLY_HERE: Record<string, Partial<Record<Verb, Branch[]>>> = {
  locker: { open: [{ when: cond.flag("locker.open"), do: [act.say("locker.look.open")] }, otherwise(act.say("locker.locked"))] },
  sacks: { push: say("sacks.push"), take: say("sacks.look") },
  drain: { open: say("drain.open"), take: say("drain.use") },
  beacon: { push: say("beacon.use") },
  dispatch: { open: say("dispatch.use") },
};

function extend<T extends GameSceneHotspot | GameSceneNpc>(thing: T): T {
  const use = thing.verbs?.use, withUse = thing.withItem?.use;
  return {
    ...thing,
    verbs: { ...thing.verbs, ...(use && Object.fromEntries((LIKE_USE[thing.id] ?? []).map((verb) => [verb, use]))), ...ONLY_HERE[thing.id] },
    // The locker is opened with the key, and the letter is given to whoever takes it: "use X on Y" said another way.
    ...(withUse && { withItem: { ...thing.withItem, give: withUse } }),
  };
}

export const withEightVerbs = (content: GameContent): GameContent => ({
  ...content, verbs: EIGHT_VERBS, scenes: content.scenes?.map((scene) => ({ ...scene, hotspots: scene.hotspots?.map(extend), npcs: scene.npcs?.map(extend) })),
});
