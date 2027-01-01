"use client";
// The bar of the editor: one menu for each kind of order. It knows nothing of what they do: it draws the list of `commandsOf`.
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import type { Command } from "../editor/command";
import type { Word } from "./words";

/** Those with a capital are the name of a group, that is read; the rest only draw a line. */
const titled = (section: string) => /^\p{Lu}/u.test(section);

export function MenuBar({ commands: all, menus: named, run, onOpen, t, status, children }: { /** Something more, beside what it says. */ children?: ReactNode; commands: readonly Command[]; /** Which menus there are, in order. */ menus: readonly (readonly [id: string, name: string])[]; run: (id: string) => void; /** A menu is going to be read. */ onOpen: () => void; t: (word: Word | (string & {})) => string; status: string }) {
  const commands = all.filter(({ silent }) => !silent);
  const [open, setOpen] = useState<string | null>(null), bar = useRef<HTMLElement>(null), menus = named.filter(([id]) => commands.some((command) => command.menu === id));
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) setOpen(null); };
    window.addEventListener("pointerdown", outside, true); return () => window.removeEventListener("pointerdown", outside, true);
  }, [open]);
  const focus = (what: string) => requestAnimationFrame(() => bar.current?.querySelector<HTMLElement>(what)?.focus());
  /** The arrows go through the menus and what is in them, as in any program. */
  const keys = (e: ReactKeyboardEvent) => {
    const at = menus.findIndex(([id]) => id === (open ?? (e.target as HTMLElement).dataset.menu)), side = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    e.stopPropagation();
    if (side) { const [next] = menus[(at + side + menus.length) % menus.length]!; if (open) { setOpen(next); focus("[role=menu] button"); } else bar.current?.querySelector<HTMLElement>(`[data-menu=${next}]`)?.focus(); }
    else if (e.key === "Escape" && open) { bar.current?.querySelector<HTMLElement>(`[data-menu=${open}]`)?.focus(); setOpen(null); }
    else if (e.key === "ArrowDown" && !open) { onOpen(); setOpen(menus[at]?.[0] ?? null); focus("[role=menu] button"); }
    else if (open && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      const all = [...(bar.current?.querySelectorAll<HTMLElement>("[role=menu] button") ?? [])], now = all.indexOf(document.activeElement as HTMLElement);
      all[e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (now + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    } else return;
    e.preventDefault();
  };
  return (
    <nav ref={bar} className="pce-studio-bar" aria-label={t("Editor")} onKeyDown={keys}>
      <ul role="menubar">{menus.map(([id, name]) => {
        const list = commands.filter((command) => command.menu === id);
        return <li key={id} role="none">
          <button type="button" role="menuitem" data-menu={id} aria-haspopup="menu" aria-expanded={open === id} onClick={() => { if (open !== id) onOpen(); setOpen(open === id ? null : id); }} onPointerEnter={() => { if (open) setOpen(id); }}>{t(name)}</button>
          {open === id && <ul role="menu" aria-label={t(name)}>{list.map((command, i) => {
            const first = command.section !== list[i - 1]?.section;
            return <li key={command.id} role="none" data-first={(first && i > 0) || undefined}>
              {first && titled(command.section) && <h3>{t(command.section)}</h3>}
              <button type="button" role={command.on === undefined ? "menuitem" : "menuitemcheckbox"} {...(command.on === undefined ? {} : { "aria-checked": command.on })} data-command={command.id} aria-disabled={command.why !== undefined || undefined} title={command.why}
                onClick={() => { if (command.why !== undefined) return; if (command.on === undefined) setOpen(null); run(command.id); }}>
                <i aria-hidden>{command.on ? "✓" : ""}</i><span>{command.label}</span>{command.keys && <kbd>{command.keys.replace("Delete", t("Supr")).replace("ArrowDown", "↓")}</kbd>}
              </button>
            </li>;
          })}</ul>}
        </li>;
      })}</ul>
      <div className="pce-studio-bar-end"><output>{status}</output>{children}</div>
    </nav>
  );
}
