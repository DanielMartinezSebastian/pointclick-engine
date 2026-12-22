// Reproducir: node apps/web-demo/assets-src/generated/david-normals.mjs [--check]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const source = path.join(root, "apps/web-demo/public/assets/sprites/david");
const output = path.join(root, "apps/web-demo/public/assets/sprites/david-normals");
const upstream = path.join(root, "output/tools/spritefusion-sprite-normals");
const revision = "d14b06726cabab09c68a403ce2e684a52efbfe4c";
const executable = process.env.SPRITE_NORMALS_BIN ?? path.join(upstream, `target/release/spritefusion-sprite-normals${process.platform === "win32" ? ".exe" : ""}`);
const sequence = (prefix, count, start = 1) => Array.from({ length: count }, (_, i) => `${prefix}_${String(i + start).padStart(4, "0")}.png`);
const frames = ["david_idle.png", ...sequence("david-walk-north", 9), ...sequence("david-walk-south", 8, 3), ...sequence("david-walk-west", 9), ...sequence("david_speaking", 8)];
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const check = process.argv.includes("--check");
if (process.argv.slice(2).some((arg) => arg !== "--check")) throw new Error("Usage: node david-normals.mjs [--check]");
const previous = check ? JSON.parse(await readFile(path.join(output, "manifest.json"), "utf8")) : null;
if (check && (previous.revision !== revision || previous.frames.length !== frames.length)) throw new Error("Unexpected generator revision or frame count in manifest");
if (!check) {
  const actual = execFileSync("git", ["-C", upstream, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (actual !== revision) throw new Error(`Expected Sprite Normals ${revision}, found ${actual}`);
  const modified = execFileSync("git", ["-C", upstream, "diff", "--name-only", "--", "src"], { encoding: "utf8" }).trim();
  if (modified) throw new Error("Generator source differs from the pinned revision");
  if (execFileSync(executable, ["--version"], { encoding: "utf8" }).trim() !== "spritefusion-sprite-normals 0.1.0") throw new Error("Expected Sprite Normals CLI 0.1.0");
  await mkdir(output, { recursive: true });
}
const records = [];
for (const name of frames) {
  const inputPath = path.join(source, name);
  const normalName = name.replace(/\.png$/, "_n.png");
  const outputPath = path.join(output, normalName);
  const inputBytes = await readFile(inputPath);
  const { data: color, info } = await sharp(inputBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // El paseo tiene un lienzo ~3× mayor que idle/habla: escalar las distancias de autoría.
  const scale = info.height / 255;
  const settings = { normalStrength: 1, shapeStrength: 1.15, shapeRadius: 14 * scale,
    shapeSoftness: 1.2 * scale, detailStrength: 0.6 * scale, detailScale: 1.2 * scale };
  if (!check) execFileSync(executable, [inputPath, "-o", outputPath, "--force", "--normal-format", "opengl",
    ...Object.entries(settings).flatMap(([key, value]) => [`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, String(value)])], { stdio: "pipe" });
  const normalBytes = await readFile(outputPath);
  const { data: normal, info: n } = await sharp(normalBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== n.width || info.height !== n.height) throw new Error(`Canvas mismatch: ${name}`);
  let samples = 0;
  for (let i = 0; i < color.length; i += 4) {
    if (color[i + 3] !== normal[i + 3]) throw new Error(`Alpha mismatch: ${name}, pixel ${i / 4}`);
    if (normal[i + 3] > 128) {
      const length = Math.hypot(...[normal[i], normal[i + 1], normal[i + 2]].map((v) => v / 127.5 - 1));
      if (Math.abs(length - 1) > 0.015) throw new Error(`Invalid normal: ${name}, pixel ${i / 4}`);
      samples++;
    }
  }
  if (!samples) throw new Error(`Empty sprite: ${name}`);
  const record = { color: `/assets/sprites/david/${name}`, normal: `/assets/sprites/david-normals/${normalName}`,
    width: info.width, height: info.height, sourceSha256: sha256(inputBytes), normalSha256: sha256(normalBytes), settings };
  if (check && JSON.stringify(record) !== JSON.stringify(previous.frames.find((f) => f.color === record.color))) throw new Error(`Manifest mismatch: ${name}`);
  if (sha256(await readFile(inputPath)) !== record.sourceSha256) throw new Error(`Source changed: ${name}`);
  records.push(record);
}
if (!check) await writeFile(path.join(output, "manifest.json"), JSON.stringify({
  tool: "https://github.com/Hugo-Dz/spritefusion-sprite-normals", revision,
  version: "0.1.0", normalFormat: "OpenGL (+Y up)", binarySha256: sha256(await readFile(executable)),
  buildNote: "Windows local build disables clap terminal-color features only; generator src is unchanged. See README.md.",
  frames: records,
}, null, 2) + "\n");
console.log(`PASS ${records.length} David normal maps: dimensions, exact alpha, unit normals, source/output hashes${check ? " and manifest" : ""}`);
