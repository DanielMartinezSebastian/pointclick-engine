// A game as whoever starts gets it: created from the packed packages, installed, tested, built and served.
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp" };

/** `options` are those of `create-pointclick-game`. The result has its address and `close`, which deletes it. It needs the network. */
export async function createdGame(options = "") {
  const root = process.cwd(), dir = mkdtempSync(path.join(tmpdir(), "pointclick-create-")), game = path.join(dir, "My Game");
  const run = (command, cwd = game) => execSync(command, { cwd, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
  let server;
  const close = () => { server?.close(); rmSync(dir, { recursive: true, force: true }); };
  try {
    run(`npm pack -w packages/engine-core -w packages/engine-renderer-r3f -w packages/engine-ui -w packages/create-pointclick-game --pack-destination "${dir}"`, root);
    const packs = readdirSync(dir).filter((f) => f.endsWith(".tgz")), pack = (name) => path.join(dir, packs.find((f) => f.includes(name)));
    // The template, taken out of its package: if a file is missing on publishing it, it shows here.
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "x", private: true }));
    run(`npm i --no-audit --no-fund "${pack("create-pointclick-game")}"`, dir);
    run(`node node_modules/create-pointclick-game/index.mjs "My Game" ${options}`, dir);
    const manifest = JSON.parse(readFileSync(path.join(game, "package.json"), "utf8"));
    assert.equal(manifest.name, "my-game");
    assert.ok(existsSync(path.join(game, ".gitignore")));
    const local = Object.fromEntries(["engine-core", "engine-renderer-r3f", "engine-ui"].map((name) => [`@pointclick-engine/${name}`, `file:${pack(name).replaceAll("\\", "/")}`]));
    writeFileSync(path.join(game, "package.json"), JSON.stringify({ ...manifest, dependencies: { ...manifest.dependencies, ...local }, overrides: { "@pointclick-engine/engine-core": local["@pointclick-engine/engine-core"] } }));
    run("npm i --no-audit --no-fund");
    assert.ok(!existsSync(path.join(game, "node_modules/@react-three/rapier")), "it does not install the heavy physics");
    run("npm test");
    console.log("its tests pass: it can be finished without a screen");
    run("npm run build");
    const dist = path.join(game, "dist"), js = readdirSync(path.join(dist, "assets")).filter((f) => f.endsWith(".js"));
    console.log(`built: ${Math.round(js.reduce((n, f) => n + readFileSync(path.join(dist, "assets", f)).length, 0) / 1024)} KB of JavaScript, not compressed`);

    server = http.createServer((request, response) => {
      const file = path.join(dist, request.url === "/" ? "index.html" : decodeURIComponent(request.url));
      if (!existsSync(file)) { response.writeHead(404).end(); return; }
      response.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
    });
    await new Promise((resolve) => server.listen(0, resolve));
    return { url: `http://localhost:${server.address().port}/`, close };
  } catch (error) {
    close();
    throw error;
  }
}
