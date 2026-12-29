import { readFileSync } from "node:fs";
import path from "node:path";
import { PAGES } from "../docs/guide";
import { reference } from "../docs/reference";

export const dynamic = "force-static";
export const GET = () => new Response([
  "# Point & Click Engine: the whole guide",
  ...PAGES.map(({ title, summary, markdown }) => `# ${title}\n\n${summary}\n\n${markdown}`),
  `# A complete game\n\n\`\`\`ts\n${readFileSync(path.join(process.cwd(), "app/docs/live/game.ts"), "utf8").replaceAll("\r\n", "\n").trim()}\n\`\`\``,
  `# Public names\n\n${reference().map(({ name, entries }) => `## ${name}\n\n${entries.filter(({ kind }) => kind !== "type").map((e) => `- \`${e.name}${e.signature}\`${e.text ? `: ${e.text}` : ""}`).join("\n")}`).join("\n\n")}`,
].join("\n\n---\n\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
