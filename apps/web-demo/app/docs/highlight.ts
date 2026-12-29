// Just enough colour for the examples of the guide: TypeScript and shell. The text comes from our own files, and leaves escaped.
const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const TOKENS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|let|type|interface|declare|return|async|await|function|new|of|for|if|else|true|false|null|undefined|void)\b|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$]*)(?=\()|(<\/?[A-Z][\w.]*)/g;
const KINDS = ["comment", "string", "word", "number", "call", "tag"] as const;

export function highlight(code: string, lang: string): string {
  if (lang === "bash") return escape(code).replace(/^(\S+)/gm, '<i data-t="call">$1</i>');
  if (!/^tsx?$/.test(lang)) return escape(code);
  let html = "", at = 0;
  for (const match of code.matchAll(TOKENS)) {
    const kind = KINDS[match.slice(1).findIndex((group) => group !== undefined)]!;
    html += `${escape(code.slice(at, match.index))}<i data-t="${kind}">${escape(match[0])}</i>`;
    at = match.index + match[0].length;
  }
  return html + escape(code.slice(at));
}
