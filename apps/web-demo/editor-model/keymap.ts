/**
 * Atajos del editor (21.05; la tabla completa, Blender y Unity a la vez, es la 21.17). Un único mapa: la barra,
 * la ayuda y el teclado leen de aquí. Puro: recibe lo que importa de un evento de teclado.
 */
export type ShortcutId =
  | "undo" | "redo" | "save" | "focus-outliner" | "focus-viewports" | "focus-inspector" | "focus-console"
  | "toggle-outliner" | "toggle-inspector" | "toggle-console" | "toggle-markers"
  | "help" | "play" | "frame-selection" | "reset-view" | "tool-select" | "tool-move" | "duplicate" | "delete" | "select-all" | "deselect"
  | "nudge-left" | "nudge-right" | "nudge-up" | "nudge-down" | "nudge-left-far" | "nudge-right-far" | "nudge-up-far" | "nudge-down-far";

export interface Shortcut {
  id: ShortcutId;
  /** Combinaciones como `ctrl+z`, `ctrl+shift+z`, `f6`. `ctrl` vale también para Cmd en macOS. */
  keys: readonly string[];
  label: string;
}

export const SHORTCUTS: readonly Shortcut[] = [
  { id: "undo", keys: ["ctrl+z"], label: "Deshacer" },
  { id: "redo", keys: ["ctrl+y", "ctrl+shift+z"], label: "Rehacer" },
  { id: "save", keys: ["ctrl+s"], label: "Guardar" },
  { id: "focus-outliner", keys: ["alt+1"], label: "Ir a la jerarquía" },
  { id: "focus-viewports", keys: ["alt+2"], label: "Ir a las vistas" },
  { id: "focus-inspector", keys: ["alt+3"], label: "Ir al inspector" },
  { id: "focus-console", keys: ["alt+4"], label: "Ir a la consola" },
  { id: "toggle-outliner", keys: ["ctrl+alt+1"], label: "Mostrar u ocultar la jerarquía" },
  { id: "toggle-inspector", keys: ["ctrl+alt+3"], label: "Mostrar u ocultar el inspector" },
  { id: "toggle-console", keys: ["ctrl+alt+4"], label: "Mostrar u ocultar la consola" },
  { id: "toggle-markers", keys: ["m"], label: "Mostrar u ocultar los marcadores de la vista de juego" },
  // Herramientas y edición: Blender y Unity a la vez donde no chocan (Q/W de Unity; Supr, Ctrl+D y Ctrl+A de los dos).
  { id: "help", keys: ["f1", "shift+?"], label: "Ayuda: atajos y gestos" },
  { id: "play", keys: ["ctrl+p"], label: "Jugar / Parar" },
  { id: "frame-selection", keys: ["f"], label: "Encuadrar la selección" },
  { id: "reset-view", keys: ["home"], label: "Ver la escena entera" },
  { id: "tool-select", keys: ["q"], label: "Herramienta Seleccionar" },
  { id: "tool-move", keys: ["w", "g"], label: "Herramienta Mover" },
  { id: "duplicate", keys: ["ctrl+d", "shift+d"], label: "Duplicar la selección" },
  { id: "delete", keys: ["delete", "backspace"], label: "Borrar la selección" },
  { id: "select-all", keys: ["ctrl+a"], label: "Seleccionar todo lo visible" },
  { id: "deselect", keys: ["escape", "alt+a"], label: "Quitar la selección" },
  { id: "nudge-left", keys: ["arrowleft"], label: "Mover 1 px a la izquierda" },
  { id: "nudge-right", keys: ["arrowright"], label: "Mover 1 px a la derecha" },
  { id: "nudge-up", keys: ["arrowup"], label: "Mover 1 px arriba" },
  { id: "nudge-down", keys: ["arrowdown"], label: "Mover 1 px abajo" },
  { id: "nudge-left-far", keys: ["shift+arrowleft"], label: "Mover 10 px a la izquierda" },
  { id: "nudge-right-far", keys: ["shift+arrowright"], label: "Mover 10 px a la derecha" },
  { id: "nudge-up-far", keys: ["shift+arrowup"], label: "Mover 10 px arriba" },
  { id: "nudge-down-far", keys: ["shift+arrowdown"], label: "Mover 10 px abajo" },
];

/** Lo que el mapa necesita de un `KeyboardEvent`. */
export interface KeyLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

/** La combinación de un evento, normalizada: `ctrl+shift+z`. Usa `code` para que Alt+1 funcione en cualquier teclado. */
export function chordOf(event: KeyLike): string {
  const fromCode = event.code?.match(/^(?:Key|Digit)(\w)$/)?.[1] ?? (event.code && /^F\d+$/.test(event.code) ? event.code : undefined);
  const key = (fromCode ?? event.key).toLowerCase();
  return [event.ctrlKey || event.metaKey ? "ctrl" : "", event.altKey ? "alt" : "", event.shiftKey ? "shift" : "", key].filter(Boolean).join("+");
}

/** El atajo de un evento, si lo hay. */
export function matchShortcut(event: KeyLike, shortcuts: readonly Shortcut[] = SHORTCUTS): Shortcut | undefined {
  const chord = chordOf(event);
  return shortcuts.find((s) => s.keys.includes(chord));
}

/** Texto para mostrar junto a una acción: `Ctrl+Mayús+Z`. */
export const keyLabel = (keys: string) =>
  keys.split("+").map((k) => ({ ctrl: "Ctrl", alt: "Alt", shift: "Mayús" })[k] ?? k.toUpperCase()).join("+");

/**
 * Mientras se escribe en un campo solo valen los atajos con Ctrl (guardar, deshacer del editor no: el del campo).
 * `tag` y `editable` son los del destino del evento.
 */
export function shortcutAllowed(shortcut: Shortcut, target: { tag?: string; editable?: boolean }): boolean {
  const typing = target.editable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tag ?? "");
  if (!typing) return true;
  return shortcut.id === "save";
}
