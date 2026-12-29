// A complete run of BASS, from the way out of the furnace to the credits, without a browser. It takes about a minute: it only runs if asked for.
// BASS_PLAYTHROUGH=1 npx vitest run demo-content/bass-full/sky/playthrough.test.ts
// The steps are in playthrough.steps.txt; each stretch («## n») starts from saving and loading the game of the previous one.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it, vi } from "vitest";
import { evaluateCondition, getDialogueState, getInputLockState, getSceneState, getWorldState } from "@pointclick-engine/engine-core";
import { getConditionContext } from "@pointclick-engine/engine-core/advanced";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { BASS_FULL_CONTENT } from "../index";
import { at } from "../room";
import { watchSaving } from "../saving";
import { installSkies } from "./index";
import { SKY_SAVE } from "./runtime";
import { lincTerminal } from "./terminal";

type Snapshot = ReturnType<Playthrough["save"]>;
const CYCLE = 80;
/** The park is a ring of four rooms; Danielle and her dog go round it without stopping. */
const PARK: Record<string, number[]> = { 30: [31, 33], 31: [30, 32], 32: [31, 33], 33: [30, 32] };
const steps = readFileSync(fileURLToPath(new URL("./playthrough.steps.txt", import.meta.url)), "utf8");
const stages = steps.split(/^## /m).slice(1).map((block) => { const [name, ...lines] = block.split("\n").map((l) => l.trim()); return { name: name!, lines: lines.filter((l) => l && !l.startsWith("#")) }; });

const scene = () => getSceneState().sceneId.replace("bass-s", "");
const flag = (name: string) => getWorldState().flags[name];
const shown = (id: string) => {
  const { hotspots = [], npcs = [] } = getSceneState().scene, context = getConditionContext();
  return [...hotspots, ...npcs.filter((n) => evaluateCondition(n.clickableWhen, context))].some((h) => h.id === id && evaluateCondition(h.visibleWhen, context));
};
/** Whatever changes place has one zone per place: `id`, `id@1`... */
const zone = (id: string) => {
  const found = [id, `${id}@1`, `${id}@2`, `${id}@3`].find(shown);
  if (!found) throw new Error(`cannot see ${id} en ${scene()}`);
  return found;
};

function open(snapshot?: Snapshot) {
  return createPlaythrough(BASS_FULL_CONTENT, { speechMs: 1200, stepMs: CYCLE, ...(snapshot ? { snapshot } : {}), onRuntime: (runtime) => { saving = watchSaving(runtime); return installSkies(runtime); } });
}
let saving: ReturnType<typeof watchSaving>;

async function run(pt: Playthrough, line: string, chosen: Set<string>): Promise<void> {
  const [cmd, x = "", y = ""] = line.split(/\s+/);
  const ticks = async (seconds: number, done = () => false) => { for (let t = 0; t < seconds * 1000 / CYCLE && !done(); t++) { pt.clock.advance(CYCLE); await new Promise((r) => setImmediate(r)); } };
  const walk = (room: number) => pt.use(`sc${scene()}_exit_${PARK[scene()]!.includes(room) ? room : PARK[scene()]![0]}`);
  // On loading, a wait cut halfway counts whole again: whoever has gone for a while may take longer to come back.
  const named = { use: x, look: x, talk: x, item: y }[cmd];
  if (process.env.BASS_SAVE_EVERY && named) await ticks(120, () => ["", "@1", "@2", "@3"].some((at) => shown(named + at)));
  switch (cmd) {
    case "use": return pt.use(zone(x));
    case "look": return pt.look(zone(x));
    case "talk": return pt.talk(zone(x));
    case "item": return pt.useItemOn(x, zone(y));
    case "combine": return pt.combine(x, y);
    case "bag": pt.runtime.executeCommand({ type: "inventory:use", itemId: x }); return pt.settle();
    case "at": pt.runtime.executeCommand({ type: "player:place", position: at(Number(x), Number(y)) }); return pt.settle();
    // Whatever opens a separate screen (terminal, grille) does not end until it is closed.
    case "start": case "start-item": void (cmd === "start" ? pt.use(zone(x)) : pt.useItemOn(x, zone(y))).catch(() => {}); return ticks(2.4);
    case "key": if (!lincTerminal.press(Number(x))) throw new Error(`the key ${x} no hace nada`); return ticks(1.6);
    case "esc": lincTerminal.cancel(); return pt.settle();
    case "back": lincTerminal.get().back?.(); return pt.settle();
    case "wait": for (let t = 0; t < Number(x) * 5; t++) { pt.clock.advance(200); await pt.settle(); } return;
    case "tick": return ticks(Number(x));
    case "until": await ticks(600, () => String(flag(x) ?? 0) === y); expect(String(flag(x) ?? 0), x).toBe(y); return;
    case "choose": { const c = getDialogueState().choices.find((q) => q.textKey === `t.${x}`); if (!c) throw new Error(`there is no option ${x} entre ${getDialogueState().choices.map((q) => q.textKey).join(" ")}`); return pt.choose(c.index); }
    // Goes through a whole conversation: first what has not been asked and, last, the goodbye.
    case "exhaust": for (let n = 0; n < 40; n++) { const all = getDialogueState().choices; if (!all.length) return; const c = all.find((q) => !chosen.has(q.textKey)) ?? all.at(-1)!; chosen.add(c.textKey); await pt.choose(c.index); } return;
    case "go": for (let n = 0; n < 4 && scene() !== x; n++) await walk(Number(x)); return;
    case "chase": for (let n = 0; n < 30 && !shown(x); n++) await walk(Number(flag(`l.${x}`))); zone(x); return;
    default: throw new Error(`unknown step: ${line}`);
  }
}

it.skipIf(!process.env.BASS_PLAYTHROUGH)("the story is played whole, to the credits", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let seed = 7; vi.spyOn(Math, "random").mockImplementation(() => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; });
  let snapshot: Snapshot | undefined;
  for (const { name, lines } of stages) {
    if (lines[0]?.startsWith("{")) { // starting point: room, objects and flags of the previous block, put together by hand
      const first = open(), base = first.save(); first.dispose();
      const { scene: sceneId, items, flags } = JSON.parse(lines.shift()!) as { scene: string; items: string[]; flags: Record<string, string | number | boolean> };
      snapshot = { ...base, sceneId, playerPosition: undefined, flags: { ...base.flags, ...flags }, inventory: base.inventory.map((slot, i) => (items[i] ? { id: items[i]!, name: items[i]!, spriteUrl: "/x.png", quantity: 1 } as unknown as typeof slot : null)) };
    }
    let pt = open(snapshot); const chosen = new Set<string>(), last = stages.at(-1)!.name === name;
    try {
      await pt.settle();
      for (const line of lines) {
        try {
          await run(pt, line, chosen);
          // With BASS_SAVE_EVERY, it saves and loads after each step in which the menu would let it.
          if (process.env.BASS_SAVE_EVERY && saving.ready()) {
            pt.runtime.emit({ type: "custom", name: SKY_SAVE }); const here = pt.save(); pt.dispose();
            pt = open(here); await pt.settle();
          }
        } catch (error) {
          if (last && scene() === "85") break; // the credits repeat endlessly
          throw new Error(`tramo ${name}, «${line}» en ${scene()}${getInputLockState().inputLocked ? " (bloqueado)" : ""}: ${String(error)}`);
        }
      }
      if (last) expect(scene()).toBe("85");
      pt.runtime.emit({ type: "custom", name: SKY_SAVE }); snapshot = pt.save();
    } finally { pt.dispose(); }
  }
}, 1_800_000);
