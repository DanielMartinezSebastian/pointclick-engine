/**
 * JSON of the layout file: what fits in a line of `width` characters goes in one line (points, colours, boxes); the rest, one key per line. Short,
 * readable diffs. It ends in a line break.
 */
export function formatLayout(value: unknown, width = 110): string {
  return `${format(value, "", width)}\n`;
}

function format(value: unknown, indent: string, width: number): string {
  const inline = JSON.stringify(value);
  if (value === null || typeof value !== "object" || indent.length + inline.length <= width) return inline;
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    return `[\n${value.map((v) => inner + format(v, inner, width)).join(",\n")}\n${indent}]`;
  }
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  return `{\n${entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${format(v, inner, width)}`).join(",\n")}\n${indent}}`;
}
