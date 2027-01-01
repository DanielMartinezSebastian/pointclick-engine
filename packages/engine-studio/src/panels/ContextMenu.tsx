"use client";
// What the right button opens: the orders that make sense for what is under the mouse. They are those of the bar, with their reasons when they cannot be given.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { Args, Command } from "../editor/command";

/** An order of the editor, and what it is given; `null`, a line. `label`: another name for it here. */
export type Entry = readonly [id: string, args?: Args, label?: string] | null;
export interface MenuAsked { x: number; y: number; title: string; entries: readonly Entry[] }
/** Opens one there. */
export type OpenMenu = (at: { clientX: number; clientY: number; preventDefault(): void }, title: string, entries: readonly Entry[]) => void;

export function ContextMenu({ asked: { x, y, title, entries }, commands, run, onClose, t }: { t: (word: string) => string; asked: MenuAsked; commands: readonly Command[]; run: (id: string, args?: Args) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState({ left: x, top: y });
  // Always whole in the window.
  useLayoutEffect(() => { const node = box.current; if (!node) return; const { width, height } = node.getBoundingClientRect(); setAt({ left: Math.max(4, Math.min(x, innerWidth - width - 4)), top: Math.max(4, Math.min(y, innerHeight - height - 4)) }); node.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }); }, [x, y, entries]);
  useEffect(() => {
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    window.addEventListener("pointerdown", outside, true); window.addEventListener("wheel", outside, true); window.addEventListener("blur", onClose); return () => { window.removeEventListener("pointerdown", outside, true); window.removeEventListener("wheel", outside, true); window.removeEventListener("blur", onClose); };
  }, [onClose]);
  const keys = (e: ReactKeyboardEvent) => {
    e.stopPropagation(); if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); onClose(); return; } if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return; e.preventDefault();
    const all = [...(box.current?.querySelectorAll<HTMLElement>("button") ?? [])], now = all.indexOf(document.activeElement as HTMLElement); all[e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (now + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
  };
  const seen = entries.filter((entry) => !entry || commands.some(({ id }) => id === entry[0]));
  return <div ref={box} className="pce-studio-context" role="menu" aria-label={title} data-context-menu style={at} onKeyDown={keys} onContextMenu={(e) => e.preventDefault()}>
    <h3>{title}</h3>
    {seen.map((entry, i) => {
      if (!entry) return i > 0 && seen[i - 1] && i < seen.length - 1 ? <hr key={i} /> : null; const [id, args, label] = entry, command = commands.find((one) => one.id === id)!, { on } = command;
      return <button key={i} type="button" role={on === undefined ? "menuitem" : "menuitemcheckbox"} {...(on === undefined ? {} : { "aria-checked": on })} data-command={id} aria-disabled={command.why !== undefined || undefined} title={command.why} onClick={() => { if (command.why !== undefined) return; onClose(); run(id, args); }}><i aria-hidden>{on ? "✓" : ""}</i><span>{label ?? command.label}</span>{command.keys && <kbd>{command.keys.replace("Delete", t("Supr"))}</kbd>}</button>;
    })}
  </div>;
}
