// Every public name of the packages with the first lines of its comment, taken from their types when the site is built: it cannot go stale.
import path from "node:path";
import ts from "typescript";

export interface Entry { name: string; kind: "function" | "component" | "hook" | "value" | "type"; signature: string; text: string }
export interface Module { name: string; text: string; entries: Entry[] }

const ROOT = path.join(process.cwd(), "../../packages");
const MODULES = [
  { name: "engine-core", text: "The game: content, state, scripts, saves. It runs anywhere." },
  { name: "engine-renderer-r3f", text: "The game on screen, with React Three Fiber." },
  { name: "engine-ui", text: "Menus, save slots, settings and old screens." },
];

const LONGEST = 220;
/** The first paragraph, in one line. */
const brief = (text: string) => { const first = text.split(/\n\s*\n/)[0]!.replace(/\s+/g, " ").replace(/\{@link (\S+?)\}/g, "$1").trim(); return first.length > LONGEST ? `${first.slice(0, first.lastIndexOf(" ", LONGEST))}…` : first; };

let made: Module[] | null = null;
export function reference(): Module[] {
  if (made) return made;
  const files = MODULES.map(({ name }) => path.join(ROOT, name, "dist/index.d.ts"));
  const program = ts.createProgram(files, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX, skipLibCheck: true, noEmit: true, types: [] });
  const checker = program.getTypeChecker();
  // Some names are exported only as types: what can really be imported is what the JavaScript exports.
  const scripts = files.map((file) => file.replace(/\.d\.ts$/, ".js")), built = ts.createProgram(scripts, { allowJs: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true, types: [] }), run = built.getTypeChecker();
  const real = scripts.map((script) => { const file = built.getSourceFile(script), entry = file && run.getSymbolAtLocation(file); return new Set(entry ? run.getExportsOfModule(entry).map((s) => s.getName()) : []); });
  return (made = MODULES.map(({ name, text }, i) => {
    const file = program.getSourceFile(files[i]!), entry = file && checker.getSymbolAtLocation(file);
    const entries = (entry ? checker.getExportsOfModule(entry) : []).flatMap((exported): Entry[] => {
      const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported, label = exported.getName(), at = symbol.valueDeclaration;
      const about = brief(ts.displayPartsToString(symbol.getDocumentationComment(checker)));
      if (!at || !real[i]!.has(label)) return symbol.flags & ts.SymbolFlags.Type ? [{ name: label, kind: "type", signature: "", text: about }] : [];
      const call = checker.getTypeOfSymbolAtLocation(symbol, at).getCallSignatures()[0];
      const kind = !call ? "value" : /^use[A-Z]/.test(label) ? "hook" : /^[A-Z][a-z]/.test(label) ? "component" : "function";
      return [{ name: label, kind, signature: call && kind !== "component" ? `(${call.getParameters().map((p) => p.getName().replace(/^__.*/, "options")).join(", ")})` : "", text: about }];
    });
    return { name, text, entries: entries.sort((a, b) => a.name.localeCompare(b.name)) };
  }));
}
