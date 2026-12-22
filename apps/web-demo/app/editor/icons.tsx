import type { SVGProps } from "react";

/** Iconos del editor (21.05): trazos de 16 px con `currentColor`, sin dependencias. */
const PATHS = {
  eye: "M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8Z M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  eyeOff: "M2 2l12 12 M6.6 4A6.6 6.6 0 0 1 8 3.5c4.1 0 6.5 4.5 6.5 4.5a12 12 0 0 1-1.9 2.4 M4.2 5.1A11.6 11.6 0 0 0 1.5 8S3.9 12.5 8 12.5c1 0 1.9-.3 2.7-.7",
  lock: "M4 7.5h8v6H4Z M5.5 7.5V5.5a2.5 2.5 0 0 1 5 0v2",
  unlock: "M4 7.5h8v6H4Z M5.5 7.5V5.5a2.5 2.5 0 0 1 4.8-1",
  plus: "M8 3v10 M3 8h10",
  duplicate: "M5.5 5.5h7v7h-7Z M3.5 10.5v-7h7",
  trash: "M3 4.5h10 M6.5 4.5V3h3v1.5 M4.5 4.5l.6 8.5h5.8l.6-8.5",
  cursor: "M4 2.5l8 6-3.6.6 2 3.6-1.5.8-2-3.6L4 12.5Z",
  move: "M8 1.5v13 M1.5 8h13 M8 1.5 6.3 3.2 M8 1.5l1.7 1.7 M8 14.5l-1.7-1.7 M8 14.5l1.7-1.7 M1.5 8l1.7-1.7 M1.5 8l1.7 1.7 M14.5 8l-1.7-1.7 M14.5 8l-1.7 1.7",
  marquee: "M2.5 2.5h2 M6.5 2.5h3 M11.5 2.5h2v2 M13.5 6.5v3 M13.5 11.5v2h-2 M9.5 13.5h-3 M4.5 13.5h-2v-2 M2.5 9.5v-3 M2.5 4.5v-2",
  undo: "M5.5 4 2.5 7l3 3 M2.5 7H10a3.5 3.5 0 0 1 0 7H7",
  redo: "M10.5 4l3 3-3 3 M13.5 7H6a3.5 3.5 0 0 0 0 7h3",
  save: "M3 2.5h8l2.5 2.5v8.5H3Z M5.5 2.5v3h5v-3 M5 13.5v-4h6v4",
  play: "M5 3l8 5-8 5Z",
  bulb: "M6 12.5h4 M6.5 14.5h3 M8 1.5a4.5 4.5 0 0 0-2.5 8.2V11h5V9.7A4.5 4.5 0 0 0 8 1.5Z",
  torch: "M2.5 10.5l5-5 3 3-5 5Z M7.5 5.5l2-3 4 4-3 2 M11 1.5l1-1 M14.5 5l1-1 M13 2.5l1.5-1",
  gizmo: "M8 2.5v11 M2.5 8h11 M8 8l4-4 M8 2.5 6.8 3.7 M8 2.5l1.2 1.2 M13.5 8l-1.2-1.2 M13.5 8l-1.2 1.2",
  focus: "M2.5 5.5v-3h3 M10.5 2.5h3v3 M13.5 10.5v3h-3 M5.5 13.5h-3v-3 M8 6v4 M6 8h4",
  vertex: "M3 12l3-8 7 3-4 6Z M3 12h.01 M6 4h.01 M13 7h.01 M9 13h.01",
  chevron: "M4.5 6l3.5 3.5L11.5 6",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, ...props }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.3}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      <path d={PATHS[name]} />
    </svg>
  );
}
