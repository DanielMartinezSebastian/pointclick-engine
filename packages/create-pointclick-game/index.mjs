#!/usr/bin/env node
// npm create pointclick-game my-adventure
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const wanted = process.argv[2];
if (!wanted || wanted.startsWith("-")) {
  console.log("Usage: npm create pointclick-game <folder>");
  process.exit(wanted ? 0 : 1);
}
const target = path.resolve(wanted), name = path.basename(target).toLowerCase().replace(/[^a-z0-9-~._]+/g, "-").replace(/^[-._]+/, "") || "my-adventure";
if (existsSync(target) && readdirSync(target).length > 0) {
  console.error(`${target} already exists and is not empty.`);
  process.exit(1);
}
mkdirSync(target, { recursive: true });
cpSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "template"), target, { recursive: true });
// npm does not publish files with this name.
renameSync(path.join(target, "_gitignore"), path.join(target, ".gitignore"));
const manifest = path.join(target, "package.json");
writeFileSync(manifest, JSON.stringify({ ...JSON.parse(readFileSync(manifest, "utf8")), name }, null, 2) + "\n");
// Each game keeps its own saves, even on the same web address.
const game = path.join(target, "src", "Game.tsx");
writeFileSync(game, readFileSync(game, "utf8").replace("my-adventure:v1", `${name}:v1`));

console.log(`\nYour adventure is in ${target}\n\n  cd ${wanted}\n  npm install\n  npm run dev\n\nStart with src/game/content.ts\n`);
