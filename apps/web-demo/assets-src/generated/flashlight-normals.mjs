import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const folder = path.join(root, "apps/web-demo/public/assets/adventure/flashlight");
const upstream = path.join(root, "output/tools/spritefusion-sprite-normals");
const bin = process.env.SPRITE_NORMALS_BIN ?? path.join(upstream, `target/release/spritefusion-sprite-normals${process.platform === "win32" ? ".exe" : ""}`);
const revision = "d14b06726cabab09c68a403ce2e684a52efbfe4c";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const check = process.argv.includes("--check");
const manifestPath = path.join(folder, "normals/manifest.json");
const previous = check ? JSON.parse(await readFile(manifestPath, "utf8")) : null;
if (!check && execFileSync("git", ["-C", upstream, "rev-parse", "HEAD"], { encoding: "utf8" }).trim() !== revision) throw new Error("Unexpected generator revision");
await mkdir(path.join(folder, "normals"), { recursive: true });
const frames = [];
for (const direction of ["east", "west", "south", "north"]) {
  const name = `flashlight-${direction}-v2.png`, normalName = name.replace(".png", "_n.png");
  const input = path.join(folder, name), output = path.join(folder, "normals", normalName);
  const settings = { normalStrength: 1, shapeStrength: 1.1, shapeRadius: 28, shapeSoftness: 2, detailStrength: 0.6, detailScale: 2 };
  if (!check) execFileSync(bin, [input, "-o", output, "--force", "--normal-format", "opengl",
    ...Object.entries(settings).flatMap(([key, value]) => [`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, String(value)])]);
  const original = await readFile(input), bytes = await readFile(output);
  const a = await sharp(original).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) throw new Error(`Dimensions: ${name}`);
  for (let i = 0; i < a.data.length; i += 4) {
    if (a.data[i + 3] !== b.data[i + 3]) throw new Error(`Alpha: ${name}`);
    if (b.data[i + 3] > 128 && Math.abs(Math.hypot(...[0, 1, 2].map((c) => b.data[i + c] / 127.5 - 1)) - 1) > 0.015) throw new Error(`Normal: ${name}`);
  }
  const record = { color: name, normal: `normals/${normalName}`, width: a.info.width, height: a.info.height, sourceSha256: hash(original), normalSha256: hash(bytes), settings };
  if (check && JSON.stringify(record) !== JSON.stringify(previous.frames.find((f) => f.color === name))) throw new Error(`Manifest: ${name}`);
  frames.push(record);
}
if (!check) await writeFile(manifestPath, JSON.stringify({ tool: "https://github.com/Hugo-Dz/spritefusion-sprite-normals", revision, format: "OpenGL (+Y up)", binarySha256: hash(await readFile(bin)), frames }, null, 2) + "\n");
console.log(`PASS ${frames.length} flashlight normal maps: dimensions, alpha, normals and hashes`);
