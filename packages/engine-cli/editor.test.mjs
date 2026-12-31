import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { editorAddress, give, orderOf } from "./editor.mjs";

/** An editor that only remembers what it is told. */
const fake = () => { const told = []; return { told, observe: async () => ({ ok: true, value: { scene: "hall" } }), commands: async (menu) => ({ ok: true, value: [{ id: "edit.undo", label: "Undo", menu }] }), snapshot: async () => ({ ok: true, value: { png: "data:image/png;base64,AAAA", width: 2, height: 1 } }), run: async (id, args) => { told.push([id, args]); return id === "bad" ? { ok: false, error: { code: "no", message: "It cannot be done." } } : { ok: true, value: args }; }, errors: () => [], close: async () => {} }; };

describe("the orders of the editor, from a terminal", () => {
  it("asks for the editor, and leaves the rest of the address", () => { expect(editorAddress("http://localhost:3000/game?lang=en")).toBe("http://localhost:3000/game?lang=en&editor="); expect(editorAddress("http://a.b/?editor=power")).toBe("http://a.b/?editor=power"); });
  it("reads an order and what it takes", () => { expect(orderOf("edit.undo")).toEqual({ id: "edit.undo", args: {} }); expect(orderOf('content.set {"path":"a/b","value":1}')).toEqual({ id: "content.set", args: { path: "a/b", value: 1 } }); expect(orderOf("content.set {oh")).toContain("not JSON"); expect(orderOf("content.set [1]")).toContain("object"); expect(orderOf("{}")).toContain("order"); });
  it("gives it to whoever does it", async () => { const editor = fake(); expect(await give(editor, { id: "observe", args: {} })).toEqual({ ok: true, value: { scene: "hall" } }); await give(editor, { id: "content.set", args: { path: "a" } }); expect(editor.told).toEqual([["content.set", { path: "a" }]]); });
});

describe("the MCP server", () => {
  it("greets, tells its tools and does what it is asked", async () => {
    // In a process of its own, as whoever uses it does; its editor is a false one.
    const here = (path) => JSON.stringify(new URL(path, import.meta.url).href), code = `
      import { StdioServerTransport } from "@modelcontextprotocol/server/stdio"; import { createMcpServer } from ${here("./mcp.mjs")};
      const editor = { observe: async () => ({ ok: true, value: { scene: "hall" } }), snapshot: async () => ({ ok: true, value: { png: "data:image/png;base64,AAAA", width: 2 } }), commands: async () => ({ ok: true, value: [{ id: "edit.undo", label: "Undo", why: "Nothing yet." }] }), run: async (id, args) => (id === "bad" ? { ok: false, error: { code: "no", message: "It cannot be done." } } : { ok: true, value: args }), batch: async (orders) => (orders.some(({ id }) => id === "bad") ? { ok: false, error: { code: "no", message: "Order 2, bad: It cannot be done." } } : { ok: true, value: orders.map(({ args }) => args) }), errors: () => ["Oh."] };
      await createMcpServer(async () => editor).connect(new StdioServerTransport());`;
    const child = spawn(process.execPath, ["--input-type=module", "-e", code], { cwd: fileURLToPath(new URL(".", import.meta.url)), stdio: ["pipe", "pipe", "inherit"] }), waiting = new Map(); let rest = "", next = 1;
    child.stdout.on("data", (data) => { rest += data; const lines = rest.split("\n"); rest = lines.pop(); for (const line of lines.filter(Boolean)) { const message = JSON.parse(line); waiting.get(message.id)?.(message); } });
    const ask = (method, params) => new Promise((ready) => { const id = next++; waiting.set(id, ready); child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`); }), call = async (name, args = {}) => (await ask("tools/call", { name, arguments: args })).result;
    try {
      const hello = await ask("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } }); expect(hello.result.serverInfo.name).toBe("pointclick"); expect(hello.result.instructions).toContain("content.set"); child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
      expect((await ask("tools/list", {})).result.tools.map(({ name }) => name).sort()).toEqual(["batch", "commands", "look", "run"]);
      const seen = await call("look"); expect(seen.content[0]).toEqual({ type: "image", data: "AAAA", mimeType: "image/png" }); expect(JSON.parse(seen.content[1].text).value).toMatchObject({ scene: "hall", picture: { width: 2 }, errors: ["Oh."] });
      expect(JSON.parse((await call("commands")).content[0].text).value).toEqual([{ id: "edit.undo", label: "Undo", not_now: "Nothing yet." }]);
      expect(JSON.parse((await call("run", { id: "content.set", args: { path: "a", value: 1 } })).content[0].text)).toEqual({ ok: true, value: { path: "a", value: 1 } });
      const stopped = await call("batch", { orders: [{ id: "a", args: { n: 1 } }, { id: "bad" }, { id: "c" }] }); expect(stopped.isError).toBe(true); expect(JSON.parse(stopped.content[0].text)).toMatchObject({ ok: false, error: { message: "Order 2, bad: It cannot be done." } }); expect(JSON.parse((await call("batch", { orders: [{ id: "a", args: { n: 1 } }] })).content[0].text)).toEqual({ ok: true, value: [{ n: 1 }] });
    } finally { child.kill(); }
  }, 30_000);
});
