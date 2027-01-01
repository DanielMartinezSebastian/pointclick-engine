// The guide of `docs/guide`, read when the site is built. One source: the same files are read on GitHub, by agents and here.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Marked, type Tokens } from "marked";
import { highlight } from "./highlight";

export interface Heading { id: string; text: string }
export interface GuidePage { slug: string; title: string; summary: string; markdown: string; /** Those with the same one go together, under its name. */ section?: string }

const FOLDER = path.join(process.cwd(), "../../docs/guide");

function read(file: string): GuidePage {
  const [, head = "", body = ""] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(path.join(FOLDER, file), "utf8").replaceAll("\r\n", "\n")) ?? [];
  const field = (name: string) => new RegExp(`^${name}: (.*)$`, "m").exec(head)?.[1] ?? "";
  return { slug: file.replace(/^\d+-|\.md$/g, ""), title: field("title"), summary: field("summary"), markdown: body.trim(), ...(field("section") ? { section: field("section") } : {}) };
}
/** In reading order: the number at the start of each file. */
export const PAGES: GuidePage[] = readdirSync(FOLDER).filter((file) => /^\d+-.*\.md$/.test(file)).sort().map(read);
export const FIRST = PAGES[0]!.slug;
export const linkTo = (slug: string) => (slug === FIRST ? "/docs" : `/docs/${slug}`);

const SITE = "../../apps/web-demo/public";
const plain = (html: string) => html.replace(/<[^>]+>/g, "").replaceAll("&#39;", "'").replaceAll("&amp;", "&").replaceAll("&quot;", '"');
export const anchor = (text: string) => plain(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function render({ markdown }: Pick<GuidePage, "markdown">): { html: string; headings: Heading[] } {
  const headings: Heading[] = [], marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens), id = anchor(html);
        if (depth === 2) headings.push({ id, text: plain(html) });
        return `<h${depth} id="${id}"><a href="#${id}">${html}</a></h${depth}>\n`;
      },
      // The pictures of the guide are those of the site: from the file, by their path in the repository; here, by their address.
      image({ href, text }) { return `<img src="${href.replace(SITE, "")}" alt="${text}" loading="lazy">`; },
      code({ text, lang = "" }) {
        const [name = ""] = lang.split(" "), file = /file=(\S+)/.exec(lang)?.[1];
        return `<figure>${file ? `<figcaption>${file}</figcaption>` : ""}<pre data-lang="${name}" tabindex="0"><code>${highlight(text, name)}</code></pre></figure>\n`;
      },
      table(token) {
        const cell = (c: Tokens.TableCell, tag: string) => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`, titled = token.header.some(({ text }) => text);
        return `<div data-table tabindex="0"><table>${titled ? `<thead><tr>${token.header.map((c) => cell(c, "th")).join("")}</tr></thead>` : ""}<tbody>${token.rows.map((row) => `<tr>${row.map((c) => cell(c, "td")).join("")}</tr>`).join("")}</tbody></table></div>\n`;
      },
    },
  });
  return { html: marked.parse(markdown, { async: false }), headings };
}
