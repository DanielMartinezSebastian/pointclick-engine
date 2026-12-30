#!/usr/bin/env node
// npm create pointclick-game my-adventure [-- --template mist-post]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), TEMPLATES = ["basic", "mist-post"];
const args = process.argv.slice(2), at = args.findIndex((arg) => arg === "--template" || arg.startsWith("--template="));
const template = at < 0 ? "basic" : args[at].includes("=") ? args[at].split("=")[1] : args[at + 1];
if (at >= 0) args.splice(at, args[at].includes("=") ? 1 : 2);
const wanted = args[0];
if (!wanted || wanted.startsWith("-")) {
  console.log("Usage: npm create pointclick-game <folder> [-- --template basic|mist-post]\n\n  basic      two rooms and a key, to start from (the default)\n  mist-post  a whole short adventure, with its art, to be taken apart");
  process.exit(wanted ? 0 : 1);
}
if (!TEMPLATES.includes(template)) {
  console.error(`There is no template "${template}". There are: ${TEMPLATES.join(", ")}.`);
  process.exit(1);
}
const target = path.resolve(wanted), name = path.basename(target).toLowerCase().replace(/[^a-z0-9-~._]+/g, "-").replace(/^[-._]+/, "") || "my-adventure";
if (existsSync(target) && readdirSync(target).length > 0) {
  console.error(`${target} already exists and is not empty.`);
  process.exit(1);
}
mkdirSync(target, { recursive: true });
cpSync(path.join(HERE, "template"), target, { recursive: true });
if (template !== "basic") {
  // The others are written over the basic one, which has the tools of the project. Its drawings are not needed.
  rmSync(path.join(target, "public", "art"), { recursive: true });
  cpSync(path.join(HERE, `template-${template}`), target, { recursive: true });
}
// npm does not publish files with this name.
renameSync(path.join(target, "_gitignore"), path.join(target, ".gitignore"));
const manifest = path.join(target, "package.json");
writeFileSync(manifest, JSON.stringify({ ...JSON.parse(readFileSync(manifest, "utf8")), name }, null, 2) + "\n");
// Each game keeps its own saves, even on the same web address.
const game = path.join(target, "src", "Game.tsx");
writeFileSync(game, readFileSync(game, "utf8").replace("my-adventure:v1", `${name}:v1`));

console.log(`\nYour adventure is in ${target}\n\n  cd ${wanted}\n  npm install\n  npm run dev\n\nStart with src/game/content.ts\n`);
