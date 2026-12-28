// Recorrido completo de BASS, de la salida del horno a los créditos, sin navegador. Tarda cerca de un minuto: solo corre si se pide.
//   BASS_PLAYTHROUGH=1 npx vitest run demo-content/bass-full/sky/playthrough.test.ts
// Los pasos están en playthrough.steps.txt; cada tramo («## n») parte de guardar y cargar la partida del anterior.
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
/** El parque es un corro de cuatro salas; Danielle y su perro lo recorren sin parar. */
const PARK: Record<string, number[]> = { 30: [31, 33], 31: [30, 32], 32: [31, 33], 33: [30, 32] };
const steps = readFileSync(fileURLToPath(new URL("./playthrough.steps.txt", import.meta.url)), "utf8");
const stages = steps.split(/^## /m).slice(1).map((block) => { const [name, ...lines] = block.split("\n").map((l) => l.trim()); return { name: name!, lines: lines.filter((l) => l && !l.startsWith("#")) }; });

const scene = () => getSceneState().sceneId.replace("bass-s", "");
const flag = (name: string) => getWorldState().flags[name];
const shown = (id: string) => {
  const { hotspots = [], npcs = [] } = getSceneState().scene, context = getConditionContext();
  return [...hotspots, ...npcs.filter((n) => evaluateCondition(n.clickableWhen, context))].some((h) => h.id === id && evaluateCondition(h.visibleWhen, context));
};
/** Lo que cambia de sitio tiene una zona por sitio: `id`, `id@1`... */
const zone = (id: string) => {
  const found = [id, `${id}@1`, `${id}@2`, `${id}@3`].find(shown);
  if (!found) throw new Error(`no se ve ${id} en ${scene()}`);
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
  // Al cargar, una espera a medias vuelve a contar entera: quien se ha ido un rato puede tardar más en volver.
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
    // Lo que abre una pantalla aparte (terminal, rejilla) no acaba hasta cerrarla.
    case "start": case "start-item": void (cmd === "start" ? pt.use(zone(x)) : pt.useItemOn(x, zone(y))).catch(() => {}); return ticks(2.4);
    case "key": if (!lincTerminal.press(Number(x))) throw new Error(`la tecla ${x} no hace nada`); return ticks(1.6);
    case "esc": lincTerminal.cancel(); return pt.settle();
    case "back": lincTerminal.get().back?.(); return pt.settle();
    case "wait": for (let t = 0; t < Number(x) * 5; t++) { pt.clock.advance(200); await pt.settle(); } return;
    case "tick": return ticks(Number(x));
    case "until": await ticks(600, () => String(flag(x) ?? 0) === y); expect(String(flag(x) ?? 0), x).toBe(y); return;
    case "choose": { const c = getDialogueState().choices.find((q) => q.textKey === `t.${x}`); if (!c) throw new Error(`no está la opción ${x} entre ${getDialogueState().choices.map((q) => q.textKey).join(" ")}`); return pt.choose(c.index); }
    // Agota una conversación: primero lo que no se ha preguntado y, al final, la despedida.
    case "exhaust": for (let n = 0; n < 40; n++) { const all = getDialogueState().choices; if (!all.length) return; const c = all.find((q) => !chosen.has(q.textKey)) ?? all.at(-1)!; chosen.add(c.textKey); await pt.choose(c.index); } return;
    case "go": for (let n = 0; n < 4 && scene() !== x; n++) await walk(Number(x)); return;
    case "chase": for (let n = 0; n < 30 && !shown(x); n++) await walk(Number(flag(`l.${x}`))); zone(x); return;
    default: throw new Error(`paso desconocido: ${line}`);
  }
}

it.skipIf(!process.env.BASS_PLAYTHROUGH)("la historia se juega entera, hasta los créditos", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let seed = 7; vi.spyOn(Math, "random").mockImplementation(() => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; });
  let snapshot: Snapshot | undefined;
  for (const { name, lines } of stages) {
    if (lines[0]?.startsWith("{")) { // punto de partida: sala, objetos y marcas del bloque anterior, montado a mano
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
          // Con BASS_SAVE_EVERY, guarda y carga tras cada paso en el que el menú dejaría guardar.
          if (process.env.BASS_SAVE_EVERY && saving.ready()) {
            pt.runtime.emit({ type: "custom", name: SKY_SAVE }); const here = pt.save(); pt.dispose();
            pt = open(here); await pt.settle();
          }
        } catch (error) {
          if (last && scene() === "85") break; // los créditos se repiten sin fin
          throw new Error(`tramo ${name}, «${line}» en ${scene()}${getInputLockState().inputLocked ? " (bloqueado)" : ""}: ${String(error)}`);
        }
      }
      if (last) expect(scene()).toBe("85");
      pt.runtime.emit({ type: "custom", name: SKY_SAVE }); snapshot = pt.save();
    } finally { pt.dispose(); }
  }
}, 1_800_000);
