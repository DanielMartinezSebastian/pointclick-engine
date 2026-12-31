// The guide keeps its word: the examples compile, the links lead somewhere and the game of the front page can be finished.
import { existsSync } from "node:fs";
import path from "node:path";
import * as engine from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import ts from "typescript";
import { expect, it } from "vitest";
import { linkTo, PAGES, render } from "./guide";
import { CONTENT } from "./live/game";
import { reference } from "./reference";

/** The examples of each page, as files next to this one that only exist for the compiler. */
const examples = () => new Map(PAGES.flatMap(({ slug, markdown }) => [...markdown.matchAll(/^```(tsx?)([^\n]*)\n([\s\S]*?)^```/gm)].map(([, lang, info, code], i): [string, string] =>
  [path.join(__dirname, "__examples__", slug, /file=(\S+)/.exec(info!)?.[1] ?? `example-${i + 1}.${lang}`).replaceAll("\\", "/"), code!])));

it("every example of the guide compiles", () => {
  const files = examples(), options: ts.CompilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX, strict: true, skipLibCheck: true, noEmit: true, lib: ["lib.es2022.d.ts", "lib.dom.d.ts"], types: [] };
  const host = ts.createCompilerHost(options), { fileExists, getSourceFile, readFile } = host;
  const folders = new Set([...files.keys()].map((name) => path.posix.dirname(name)));
  host.fileExists = (name) => files.has(name) || fileExists(name);
  host.directoryExists = (name) => folders.has(name) || ts.sys.directoryExists(name);
  host.readFile = (name) => files.get(name) ?? readFile(name);
  host.getSourceFile = (name, target, ...rest) => (files.has(name) ? ts.createSourceFile(name, files.get(name)!, target) : getSourceFile(name, target, ...rest));
  const issues = ts.getPreEmitDiagnostics(ts.createProgram([...files.keys()], options, host)).map(({ file, start, messageText }) => `${file ? `${path.basename(path.dirname(file.fileName))}/${path.basename(file.fileName)}:${file.getLineAndCharacterOfPosition(start!).line + 1}` : ""} ${ts.flattenDiagnosticMessageText(messageText, " ")}`);
  expect(files.size).toBeGreaterThan(20);
  expect(issues).toEqual([]);
}, 60_000);

it("every link of the guide leads somewhere", () => {
  const known = new Set([...PAGES.map(({ slug }) => linkTo(slug)), "/docs/reference"]), app = path.join(process.cwd(), "app");
  const dead = PAGES.flatMap(({ slug, markdown }) => [...render({ markdown }).html.matchAll(/href="(\/[^"#?]*)/g)].map(([, href]) => href!).filter((href) => !known.has(href) && !["page.tsx", "route.ts"].some((file) => existsSync(path.join(app, href, file)))).map((href) => `${slug}: ${href}`));
  expect(dead).toEqual([]);
});

it("every page has a title, a summary and something to say", () => {
  for (const { slug, title, summary, markdown } of PAGES) expect([slug, title.length > 3, summary.length > 20, markdown.length > 500]).toEqual([slug, true, true, true]);
});

it("the reference knows the public names", () => {
  const [core, renderer, ui] = reference();
  expect(core!.entries.find(({ name }) => name === "createGameRuntime")).toMatchObject({ kind: "function" });
  expect(renderer!.entries.find(({ name }) => name === "GameViewport")).toMatchObject({ kind: "component" });
  expect(ui!.entries.length).toBeGreaterThan(20);
  expect(core!.entries.filter(({ kind }) => kind !== "type").map(({ name }) => name).sort()).toEqual(Object.keys(engine).sort());
}, 60_000);

it("the duck solves the case", async () => {
  expect(engine.validateContent(CONTENT).filter(({ code }) => code !== "flag-never-set")).toEqual([]);
  const game = createPlaythrough(CONTENT);
  await game.use("computer");
  expect(game.state().flags["bug.fixed"]).toBeUndefined();
  await game.use("duck");
  expect(game.state().inventory).toEqual(["duck"]);
  await game.useItemOn("duck", "computer");
  expect(game.state().flags["bug.fixed"]).toBe(true);
  game.dispose();
});
