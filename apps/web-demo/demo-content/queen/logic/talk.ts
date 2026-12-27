// Las conversaciones (`.DOG`): un árbol con hasta cuatro respuestas por nivel, que se van gastando.
import raw from "./dialogues.json";
import type { World } from "./world";

/** Cada nodo es [frase, siguiente, marca, valor]; el primero de un nivel es de la otra persona. */
export interface Dialogue { key: number; voice: number; tree: number[][][]; joe: Record<string, string>; person: Record<string, string>; first: string; again: string[]; gifts: number[][]; cut?: [number, number, string] }
export const DIALOGUES = raw as unknown as Record<string, Dialogue>;
export interface Option { index: number; text: string }
export interface TalkStage { say(who: "joe" | "person", text: string, voice: string): Promise<void>; choose(options: Option[]): Promise<number> }
type Node = [number, number, number, number];

/** La grabación de una frase, sin su número de página: conversación, frase en hexadecimal y quién habla. */
const file = (voice: number, id: "SSSS" | "XXXX" | number, who: "J" | "P") => `${String(voice).padStart(2, "0")}${typeof id === "string" ? id : (id & 0xffff).toString(16).padStart(4, "0")}${who}`;
const MAX_TURNS = 200;

/** Una conversación entera. Devuelve la escena que la sigue, si la hay. */
export async function converse(world: World, name: string, stage: TalkStage): Promise<string | null> {
  const talk = DIALOGUES[name]!, tree = talk.tree.map((level) => level.map((n) => [...n] as Node)), levels = tree.map((_, i) => i + 1);
  const node = (level: number, i: number): Node => tree[level - 1]?.[i] ?? [0, 0, 0, 0];
  const chosen = (i: number) => world.recall(`t${talk.key}.${i}`) ?? 0, choose = (i: number, value: number) => world.remember(`t${talk.key}.${i}`, value);
  const met = world.recall(`t${talk.key}.met`) === 1;
  /** Una respuesta ya dada no vuelve a salir (salvo la de despedirse, en otra conversación). */
  const spend = (level: number, i: number) => { const n = node(level, i); if (level === 1 && n[1] !== -1) choose(i, -1); n[0] = -1; n[1] = -1; };
  for (let i = 1; i <= 4; i++) {
    const value = chosen(i), n = node(1, i);
    if (value > 0) n[0] = value; else if (value === -1 && n[2] >= 0) n.fill(-1);
  }

  const hello = met ? talk.again[1]! : talk.first;
  if (hello && hello[0] !== "0") await stage.say("joe", hello, file(talk.voice, met ? "XXXX" : "SSSS", "J"));
  let level = 1, value = 0, head = node(1, 0)[0];
  for (let turn = 0; value !== -1; turn++) {
    if (turn > MAX_TURNS) throw Error(`${name}: la conversación no acaba`);
    let line = met && head === 1 ? talk.again[0]! : talk.person[head] ?? "", voice = file(talk.voice, met && head === 1 ? "XXXX" : head, "P");
    if (!line && value > 1) { line = talk.person[value] ?? ""; voice = file(talk.voice, value, "P"); }
    const options: Option[] = [];
    for (let i = 1; i <= 4; i++) {
      const [id, , slot, wanted] = node(level, i), text = talk.joe[id];
      if (text && !(slot < 0 && world.state(-slot) !== wanted)) options.push({ index: i, text });
    }
    if (line) await stage.say("person", line, voice);
    const pick = options.length === 1 ? options[0]!.index : options.length ? await stage.choose(options) : 0, old = level;
    [head, value] = node(old, pick);
    if (pick) await stage.say("joe", talk.joe[head]!, file(talk.voice, head, "J"));

    level = levels.findLast((i) => node(i, 0)[0] === head) ?? 0;
    if (!level) { level = levels.findLast((i) => [0, 1, 2, 3, 4, 5].some((j) => node(i, j)[0] === value)) ?? 0; spend(old, pick); }
    else if (node(level, 0)[1] > 0) {
      // Contestada, deja en su sitio la pregunta que la sigue.
      const follow = node(level, 0)[1];
      if (old === 1) choose(pick, follow);
      node(old, pick)[0] = follow; node(level, 0)[1] = -1;
    } else spend(old, pick);
    for (const [, , slot, to] of [node(level, 0), node(old, pick)]) if (slot > 0) world.setState(slot, to);
    if (value === -1 && talk.person[head]) await stage.say("person", talk.person[head]!, file(talk.voice, head, "P"));
  }
  for (const [slot, wanted, item] of talk.gifts as [number, number, number][]) if (world.state(slot) === wanted) { if (item > 0) world.give(item); else if (item < 0) world.take(-item); }
  world.remember(`t${talk.key}.met`, 1);
  return talk.cut && world.state(talk.cut[0]) === talk.cut[1] ? talk.cut[2] : null;
}
