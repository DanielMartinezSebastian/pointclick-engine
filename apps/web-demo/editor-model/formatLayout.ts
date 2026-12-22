/**
 * JSON del archivo de colocación (21.03): lo que cabe en una línea de `width` caracteres va en una línea (puntos,
 * colores, cajas); lo demás, una clave por línea. Diffs cortos y legibles. Termina en salto de línea.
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
