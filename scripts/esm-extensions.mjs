// node scripts/esm-extensions.mjs <dist>: completes the relative imports tsc emits («./x» → «./x.js» or «./x/index.js»), which Node does not resolve
// by itself.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? "dist");
const missing = [];
for (const name of readdirSync(root, { recursive: true })) {
  if (!/\.(js|d\.ts)$/.test(name)) continue;
  const file = join(root, name), text = readFileSync(file, "utf8");
  const next = text.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.\.?(?:\/[^"'\n]*)?)\2/g, (all, head, quote, path) => {
    if (/\.(js|json|css)$/.test(path)) return all;
    const target = resolve(dirname(file), path);
    const full = existsSync(`${target}.js`) ? `${path}.js` : existsSync(join(target, "index.js")) ? `${path.replace(/\/$/, "")}/index.js` : null;
    if (!full) { missing.push(`${name}: ${path}`); return all; }
    return `${head}${quote}${full}${quote}`;
  });
  if (next !== text) writeFileSync(file, next);
}
if (missing.length) { console.error(`Imports sin archivo:\n${missing.join("\n")}`); process.exit(1); }
