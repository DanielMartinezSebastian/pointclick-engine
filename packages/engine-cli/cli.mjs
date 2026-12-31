// `pointclick`: a game is checked, played and solved from a terminal. Every answer is one line of JSON: `{ ok: true, value }` or `{ ok: false, error: { code, message, hint } }`.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { validateContent } from "@pointclick-engine/engine-core";
import { createAgent, explore, replay } from "@pointclick-engine/engine-core/testing";
import { createJiti } from "jiti";

export const COMMANDS = {
  validate: "<content.ts> → the loose ends of the content",
  play: "<content.ts> → reads one order from each line: \"observe\", \"legalActions\" or an action, { \"do\": \"interact\", \"verb\": \"use\", \"on\": \"crate\" }",
  walk: "<content.ts> <walkthrough.json> → plays a list of actions. With --end, it has to get there",
  edit: "<address of the game> → opens it with its editor, and reads one order from each line: content.set { \"path\": …, \"value\": … }, observe, commands, snapshot { \"file\": \"now.png\" }",
  mcp: "<address of the game> → the same, as an MCP server",
  explore: "<content.ts> --end <the-end> → tries everything: whether it can be finished, how, and where one is left without a way out",
};
const OPTIONS = {
  end: { type: "string" }, export: { type: "string" }, texts: { type: "string" }, scene: { type: "string" }, seed: { type: "string" }, inside: { type: "boolean" },
  show: { type: "boolean" }, "max-states": { type: "string" }, "max-ms": { type: "string" }, help: { type: "boolean", short: "h" },
};
const HELP = {
  commands: COMMANDS,
  options: {
    "--end": "what finishes the game: the name of an `act.emit`, `scene:<id>` or `item:<id>`", "--export": "the name of the content in its file. Without it, the first one with scenes",
    "--texts": "<file.ts>#<NAME>: the words, by key, or a dictionary with its phrases, or one of each language (`#NAME.en`)", "--scene": "the first room", "--seed": "a number: the same one, the same game",
    "--show": "`edit` and `mcp` open the browser where it can be seen",
    "--inside": "`play` shows the flags too, and only the uses of an item that have an answer", "--max-states": "`explore` gives up there (4000)", "--max-ms": "or there (60000)",
  },
};

class Wrong extends Error { constructor(code, message, hint) { super(message); this.code = code; this.hint = hint; } }
const isContent = (value) => typeof value === "object" && value !== null && Array.isArray(value.scenes) && value.scenes.length > 0;

async function load(file) {
  const path = resolve(file);
  try { return await createJiti(import.meta.url, { fsCache: false, jsx: true }).import(path); }
  catch (error) { throw new Wrong("cannot-read", `${file}: ${error instanceof Error ? error.message.split("\n")[0] : error}`, "It has to be a file that Node can read by itself: the content, without components."); }
}
async function contentOf(file, name) {
  if (!file) throw new Wrong("no-content", "Which game? It needs the file with its content.", "pointclick explore src/game/content.ts --end the-end");
  const module = await load(file), found = name ? module[name] : Object.values(module).find(isContent);
  if (!isContent(found)) throw new Wrong("no-content", name ? `${file} has no content called "${name}".` : `${file} exports nothing with scenes.`, `It exports: ${Object.keys(module).join(", ") || "nothing"}.`);
  return found;
}
/** `{ key: "word" }`, `{ key: { phrases: ["word"] } }` or `{ key: ["word", "palabra"] }`: always the first one. */
async function textsOf(asked) {
  if (!asked) return undefined;
  const [file, names = ""] = asked.split("#"); let found = await load(file); for (const name of names.split(".").filter(Boolean)) found = found?.[name];
  if (typeof found !== "object" || found === null) throw new Wrong("no-texts", `There are no texts in ${asked}.`, "--texts src/game/texts.ts#TEXTS");
  return Object.fromEntries(Object.entries(found).flatMap(([key, value]) => { const word = typeof value === "string" ? value : Array.isArray(value) ? value[0] : value?.phrases?.[0]; return typeof word === "string" ? [[key, word]] : []; }));
}
function endOf(asked) {
  if (!asked) return null;
  const [, kind, id] = /^(?:(scene|item):)?(.+)$/.exec(asked);
  return kind === "scene" ? ({ scene, now }) => scene === id || now.scene.id === id : kind === "item" ? ({ gained }) => gained.includes(id) : ({ events }) => events.includes(id);
}
const number = (name, text) => { if (text === undefined) return undefined; if (!/^\d+$/.test(text)) throw new Wrong("bad-option", `--${name} is a number, and not "${text}".`); return Number(text); };
const parse = (text, what) => { try { return JSON.parse(text); } catch (error) { throw new Wrong("bad-json", `${what}: ${error.message}`, 'One order for each line: {"do":"interact","verb":"use","on":"crate"}'); } };

/** The exit code: 0, well; 1, the game has something wrong; 2, the order has. */
export async function run(argv, { input, write }) {
  const say = (value) => write(JSON.stringify(value)), done = (value) => say({ ok: true, value }), failed = ({ code, message, hint }) => say({ ok: false, error: { code, message, ...(hint ? { hint } : {}) } });
  try {
    let values, positionals;
    try { ({ values, positionals } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true })); } catch (error) { throw new Wrong("bad-option", error.message, `There are: ${Object.keys(OPTIONS).map((name) => `--${name}`).join(", ")}.`); }
    const [command, file, second] = positionals;
    if (values.help || !command) { done(HELP); return 0; }
    if (!Object.hasOwn(COMMANDS, command)) throw new Wrong("no-such-command", `There is no "${command}".`, `There are: ${Object.keys(COMMANDS).join(", ")}.`);

    if (command === "edit" || command === "mcp") {
      if (!/^https?:\/\//.test(file ?? "")) throw new Wrong("no-address", "Which game? It needs its address, with the game running.", `pointclick ${command} http://localhost:5173`);
      const { give, openEditor, orderOf } = await import("./editor.mjs"), start = () => openEditor(file, { show: values.show ?? false }).catch((error) => { throw error.code ? new Wrong(error.code, error.message, error.hint) : error; });
      if (command === "mcp") {
        const [{ createMcpServer }, { StdioServerTransport }] = await Promise.all([import("./mcp.mjs"), import("@modelcontextprotocol/server/stdio")]); let opened = null;
        await createMcpServer(() => (opened ??= start().catch((error) => { opened = null; throw error; }))).connect(new StdioServerTransport());
        await new Promise((over) => input.once("close", over)); await (await opened?.catch(() => null))?.close(); return 0;
      }
      const editor = await start(); let code = 0;
      try {
        done((await editor.observe()).value);
        for await (const line of createInterface({ input })) { if (!line.trim()) continue; const order = orderOf(line), result = typeof order === "string" ? { ok: false, error: { code: "bad-order", message: order } } : await give(editor, order); if (!result.ok) code = 1; say(result); }
        return code;
      } finally { await editor.close(); }
    }

    const content = await contentOf(file, values.export);
    if (command === "validate") {
      const issues = validateContent(content), errors = issues.filter(({ severity }) => severity === "error").length;
      done({ errors, warnings: issues.length - errors, issues }); return errors ? 1 : 0;
    }
    const seed = number("seed", values.seed), common = { ...(seed === undefined ? {} : { seed }), ...(values.scene ? { initialSceneId: values.scene } : {}) }, finished = endOf(values.end);

    if (command === "explore") {
      if (!finished) throw new Wrong("no-end", "What finishes the game?", "--end the-end (the name of an `act.emit`), --end scene:<id> or --end item:<id>");
      const maxStates = number("max-states", values["max-states"]), maxMs = number("max-ms", values["max-ms"]);
      const found = await explore(content, { ...common, finished, ...(maxStates === undefined ? {} : { maxStates }), ...(maxMs === undefined ? {} : { maxMs }) });
      done(found); return found.finishable === true && !found.deadEnds.length && !found.broken.length ? 0 : 1;
    }

    const texts = await textsOf(values.texts), agent = await createAgent(content, { ...common, ...(texts ? { texts } : {}), inside: values.inside ?? false });
    try {
      if (command === "walk") {
        if (!second) throw new Wrong("no-walkthrough", "Which walkthrough?", "pointclick walk src/game/content.ts walkthrough.json");
        let text; try { text = readFileSync(second, "utf8"); } catch (error) { throw new Wrong("cannot-read", error.message); }
        const actions = parse(text, second); if (!Array.isArray(actions)) throw new Wrong("bad-json", `${second} is not a list of actions.`);
        const played = await replay(agent, actions); if (!played.ok) { say(played); return 1; }
        if (finished && !played.value.some(finished)) { failed({ code: "not-finished", message: `The ${actions.length} steps can be done, but they do not get to ${values.end}.` }); return 1; }
        done({ steps: played.value.map(({ now: _now, ...step }, i) => ({ action: actions[i], ...step })), now: agent.observe() }); return 0;
      }
      let code = 0;
      done(agent.observe());
      for await (const line of createInterface({ input })) {
        if (!line.trim()) continue;
        try {
          const order = /^\w+$/.test(line.trim()) ? line.trim() : parse(line, "This line"), result = order === "observe" ? { ok: true, value: agent.observe() } : order === "legalActions" ? { ok: true, value: agent.legalActions() } : await agent.act(order);
          if (!result.ok) code = 1; say(result);
        } catch (error) { code = 1; failed(error instanceof Wrong ? error : { code: "failed", message: error.message }); }
      }
      return code;
    } finally { agent.dispose(); }
  } catch (error) {
    if (error instanceof Wrong) { failed(error); return 2; }
    failed({ code: "failed", message: error instanceof Error ? error.message : String(error) }); return 1;
  }
}
