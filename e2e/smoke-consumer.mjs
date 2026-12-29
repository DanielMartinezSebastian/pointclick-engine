// The packages as whoever installs them gets them: they are packed, installed in an empty project, and checked in Node, with the types, and playing
// in a browser. There is nothing of the demo there: if the engine needs a file of its, it fails.
// Use: npm run smoke:consumer (it needs the network to install the dependencies).
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const root = process.cwd(), dir = mkdtempSync(path.join(tmpdir(), "pointclick-consumer-"));
const run = (command, cwd = dir) => execSync(command, { cwd, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
let server, browser;
try {
  run(`npm pack -w packages/engine-core -w packages/engine-renderer-r3f --pack-destination "${dir}"`, root);
  for (const file of ["game.tsx", "node.mjs"]) copyFileSync(path.join(root, "e2e/consumer", file), path.join(dir, file));
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "consumer", private: true, type: "module" }));
  writeFileSync(path.join(dir, "index.html"), "<!doctype html><style>html,body,#root{margin:0;height:100%}</style><div id=root></div><script src=out.js></script>");
  await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#6b7f8f" } }).png().toFile(path.join(dir, "room.png"));
  const packs = readdirSync(dir).filter((file) => file.endsWith(".tgz")).map((file) => `./${file}`).join(" ");
  run(`npm i --no-audit --no-fund ${packs} react@19 react-dom@19 three@0.184 @react-three/fiber@9 @react-three/drei@10 zustand@5 postprocessing@6 typescript@5 @types/react@19 @types/react-dom@19 @types/three@0.184 @types/node@20 esbuild`);
  console.log(run("node node.mjs").trim());
  for (const [resolution, module] of [["bundler", "esnext"], ["nodenext", "nodenext"]]) {
    run(`npx tsc --noEmit --strict --skipLibCheck --jsx react-jsx --target es2022 --lib es2022,dom,dom.iterable --moduleResolution ${resolution} --module ${module} game.tsx`);
    console.log(`tipos con ${resolution}`);
  }
  run(`npx esbuild game.tsx --bundle --minify --jsx=automatic --outfile=out.js --define:process.env.NODE_ENV=\\"production\\" --log-level=error`);

  const types = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png" };
  server = http.createServer((request, response) => {
    const file = path.join(dir, request.url === "/" ? "index.html" : request.url);
    if (!existsSync(file)) { response.writeHead(404).end(); return; }
    response.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch({ args: ["--mute-audio"] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 }, locale: "es-ES" }), errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", (response) => { if (response.status() >= 400 && !response.url().endsWith("favicon.ico")) errors.push(`${response.status()} ${response.url()}`); });
  page.on("request", (request) => { if (/^https?:/.test(request.url()) && !request.url().startsWith(base)) errors.push(`petición externa: ${request.url()}`); });
  await page.goto(base);
  await page.waitForFunction(() => window.ready?.() === true && document.querySelector("canvas"), null, { timeout: 30000 });
  await page.waitForTimeout(3000);
  const before = await page.screenshot();
  // A click on the sign: it says its phrase, the bubble is seen and, once it closes, the game goes on.
  await page.mouse.click(700, 200);
  await page.waitForFunction(() => window.ready() === false, null, { timeout: 10000 });
  await page.waitForTimeout(900);
  const paper = async (image) => { const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0; for (let i = 0; i < data.length; i += info.channels) if (Math.min(data[i], data[i + 1], data[i + 2]) > 200) n++; return n; };
  assert.ok(await paper(await page.screenshot()) > await paper(before) + 300, "se ve el bocadillo");
  await page.waitForFunction(() => window.ready() === true, null, { timeout: 20000 });
  assert.deepEqual(errors.filter((error) => !error.includes("Failed to load resource")), []);
  console.log("juego: personaje, bocadillo y cierre, sin archivos ajenos al paquete");
} finally {
  await browser?.close();
  server?.close();
  rmSync(dir, { recursive: true, force: true });
}
