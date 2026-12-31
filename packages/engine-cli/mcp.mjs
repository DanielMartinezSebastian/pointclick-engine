// The editor of a game as an MCP server, over the standard input and output: an agent sees the game, changes anything in it while it goes on, and plays it.
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

const HOW = `This is a point and click adventure that is running, with its editor. Everything in it can be changed while it goes on, and undone with the order edit.undo.
Start with \`look\`. Then \`commands\` tells every order there is. The ones that do most:
- content.find { text }, content.list { path? }, content.get { path }, content.set { path, value }, content.reset { path? }: any value of the game (rooms, lights, things, dialogues, texts, items) by its path. What would break the game is refused.
- content.changes: what has been changed. That is what has to be written in the source files of the game when it is good: nothing here writes them.
- layers.list, layers.open { path }: the pictures and lights of the room; opening one lets it be painted.
- assets.settings, assets.change, assets.read, assets.paint, assets.palette, assets.animate: drawings, to the pixel, as text.
- play.see, play.can, play.act { action }: playing as a player would. play.at { path }, play.dialogue { id, node? }, play.stop, play.flag { name, value }: any scene of the game.
- game.room.<id>, game.moment.<id>: going to a room or to a point of the story. perf.measure, perf.layers: what it takes to draw.`;

const text = (value) => ({ type: "text", text: JSON.stringify(value) }), answer = (result) => ({ content: [text(result)], ...(result.ok ? {} : { isError: true }) });

/** `editor`: a function that gives it, opened. It is opened the first time that it is needed. */
export function createMcpServer(editor, { version = "0.0.0" } = {}) {
  const server = new McpServer({ name: "pointclick", version }, { instructions: HOW });
  server.registerTool("look", { description: "The picture of the game now, and where everything is in it: the room, the things that can be touched, the floor, the player, the pieces and what is under way. picture: false, only the data.", inputSchema: z.object({ picture: z.boolean().optional() }) }, async ({ picture = true }) => {
    const game = await editor(), state = await game.observe(); if (!state.ok) return answer(state); const seen = picture ? await game.snapshot() : null, errors = game.errors(); if (seen && !seen.ok) return answer(seen);
    const { png, ...where } = seen?.value ?? {}; return { content: [...(png ? [{ type: "image", data: png.split(",")[1], mimeType: "image/png" }] : []), text({ ok: true, value: { ...state.value, picture: where, ...(errors.length ? { errors } : {}) } })] };
  });
  server.registerTool("commands", { description: "Every order that can be given with `run`: its name, what it takes and whether it can be done now. menu: file, edit, assets, view, game, play or windows.", inputSchema: z.object({ menu: z.string().optional() }) }, async ({ menu }) => {
    const list = await (await editor()).commands(menu); return answer(list.ok ? { ok: true, value: list.value.map(({ id, label, args, why, on }) => ({ id, ...(label === id ? {} : { label }), ...(args ? { args } : {}), ...(why ? { not_now: why } : {}), ...(on === undefined ? {} : { on }) })) } : list);
  });
  server.registerTool("run", { description: "Gives an order. The answer is { ok, value } or { ok, error: { code, message, hint } }.", inputSchema: z.object({ id: z.string().describe("The name of the order, such as content.set"), args: z.record(z.string(), z.unknown()).optional().describe("What it takes") }) }, async ({ id, args = {} }) => answer(await (await editor()).run(id, args)));
  server.registerTool("batch", { description: "Several orders, one after another. It stops at the first one that cannot be done, and tells which.", inputSchema: z.object({ orders: z.array(z.object({ id: z.string(), args: z.record(z.string(), z.unknown()).optional() })).min(1).max(100) }) }, async ({ orders }) => {
    const game = await editor(), done = []; for (const [i, { id, args = {} }] of orders.entries()) { const result = await game.run(id, args); if (!result.ok) return answer({ ok: false, error: { ...result.error, message: `Order ${i + 1}, ${id}: ${result.error.message}` }, done }); done.push(result.value ?? null); } return answer({ ok: true, value: done });
  });
  return server;
}
