"use client";
// Piezas de un menú de juego: capas con foco y teclado, marco, botones, ranuras de guardado, ajustes y avisos.
// No saben de ningún juego: los textos llegan por props y el aspecto, por variables CSS (ver gameMenu.module.css).
import { createContext, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { SaveSlot } from "@pointclick-engine/engine-core";
import own from "./gameMenu.module.css";

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled)";

/** Aparta la capa para que se vea lo que hay detrás, o la vuelve a poner delante. */
const PeekContext = createContext<(on: boolean) => void>(() => undefined);

/**
 * Una capa del menú. La de arriba (`active`) se queda el teclado: Escape vuelve, las flechas mueven el foco y ninguna
 * tecla llega al juego. El ratón también lo mueve al pasar: siempre hay un solo elemento encendido. Las de debajo quedan inertes.
 */
export function MenuLayer({ label, active, onBack, dim = true, className = "", children }: {
  label: string; active: boolean; onBack?: () => void; dim?: boolean; className?: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null), [peek, setPeek] = useState(false);
  const back = useRef(onBack);
  useEffect(() => { back.current = onBack; }, [onBack]);
  useEffect(() => {
    const root = ref.current;
    if (!active || !root) return;
    const items = () => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!root.contains(document.activeElement)) (root.querySelector<HTMLElement>("[data-autofocus]:not(:disabled)") ?? items()[0])?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); if (!e.repeat) back.current?.(); return; }
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : e.key === "Tab" ? (e.shiftKey ? -1 : 1) : 0;
      if (!step) return;
      e.preventDefault();
      const all = items(), at = all.indexOf(document.activeElement as HTMLElement);
      all[at < 0 ? 0 : (at + step + all.length) % all.length]?.focus();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active]);
  const point = (e: PointerEvent) => {
    const el = e.pointerType === "mouse" && (e.target as Element).closest<HTMLElement>(FOCUSABLE);
    // Mientras se escribe el nombre de la partida, el ratón no se lleva el foco.
    if (el && el !== document.activeElement && !document.activeElement?.matches("input:not([type=range])")) el.focus({ preventScroll: true });
  };
  // Tocar cualquier otra cosa devuelve el menú; lo que ha enseñado el fondo sigue a mano.
  const settle = (e: { target: EventTarget }) => { if (peek && !(e.target as Element).closest("[data-peeking]")) setPeek(false); };
  return (
    <div ref={ref} onPointerOver={point} onPointerDownCapture={settle} onClickCapture={settle} onChangeCapture={settle} data-peek={(peek && active) || undefined} className={`${own.layer} ${dim ? own.dim : ""} ${className}`} role="dialog" aria-modal="true" aria-label={label} inert={!active}>
      <PeekContext value={setPeek}>{children}</PeekContext>
    </div>
  );
}

export function MenuPanel({ title, size = "narrow", onClose, closeLabel, footer, children }: {
  title: string; size?: "narrow" | "medium" | "wide"; onClose?: () => void; closeLabel?: string; footer?: ReactNode; children: ReactNode;
}) {
  return (
    <section className={own.panel} data-size={size}>
      <header className={own.head}>
        <span className={own.lamps} aria-hidden="true" />
        <h2>{title}</h2>
        {onClose && <button type="button" className={own.close} aria-label={closeLabel} onClick={onClose} />}
      </header>
      <div className={own.body}>{children}</div>
      {footer && <footer className={own.foot}>{footer}</footer>}
    </section>
  );
}

export function MenuButton({ primary, detail, children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; detail?: ReactNode }) {
  return (
    <button type="button" {...rest} className={`${own.button} ${className}`} data-primary={primary || undefined} data-autofocus={primary || undefined}>
      <span>{children}</span>
      {detail && <small>{detail}</small>}
    </button>
  );
}

// ── Partidas ──────────────────────────────────────────────────────────────────────────────────────────────────
export interface SlotTexts {
  title: string; save: string; load: string; slot: (n: string) => string; empty: string; corrupt: string; incompatible: string; name: string;
  saveIn: (n: string) => string; loadFrom: (n: string) => string; stored: string; back: string; played: string; place: (sceneId: string) => string; duration: (ms: number) => string; date: (ms: number) => string;
}
export const slotNumber = (index: number) => String(index + 1).padStart(2, "0");

/** Lista de ranuras con pestañas guardar/cargar. Confirmar sobrescrituras y avisar de errores es cosa del host. */
export function SlotsPanel({ slots, mode, onMode, canSave, suggestion, preview, message, onSave, onLoad, onBack, texts: t }: {
  slots: SaveSlot[]; mode: "save" | "load"; onMode?: (mode: "save" | "load") => void;
  /** `true`, o por qué no se puede guardar ahora. */
  canSave: true | string;
  /** Nombre propuesto para una ranura vacía, y la miniatura y el lugar de lo que se va a guardar. */
  suggestion: string; preview?: string | null;
  message?: { text: string; error?: boolean } | null;
  onSave: (index: number, name: string) => void; onLoad: (index: number) => void; onBack: () => void; texts: SlotTexts;
}) {
  const newest = slots.reduce((best, s) => (s.status === "saved" && (best < 0 || s.info.savedAt > (slots[best] as Extract<SaveSlot, { status: "saved" }>).info.savedAt) ? s.index : best), -1);
  const [selected, setSelected] = useState(() => (newest >= 0 ? newest : 0));
  const slot = slots[selected]!;
  const known = slot.status === "saved" ? slot.info.name : "";
  const [typed, setTyped] = useState<{ index: number; text: string } | null>(null);
  const name = typed?.index === selected ? typed.text : known || suggestion;
  const number = slotNumber(selected);
  const saving = mode === "save";
  const image = saving ? preview : slot.status === "saved" ? slot.info.thumbnail : null;
  const submit = () => (saving ? onSave(selected, name.trim() || suggestion) : onLoad(selected));
  const enabled = saving ? canSave === true : slot.status === "saved";
  return (
    <MenuPanel title={t.title} size="wide" onClose={onBack} closeLabel={t.back}
      footer={<><span className={own.stored}>{t.stored}</span><MenuButton onClick={onBack}>{t.back}</MenuButton></>}>
      {onMode && (
        <div className={own.tabs} role="tablist">
          {(["save", "load"] as const).map((m) => <button key={m} type="button" role="tab" className={own.button} aria-selected={mode === m} data-primary={mode === m || undefined} onClick={() => onMode(m)}><span>{m === "save" ? t.save : t.load}</span></button>)}
        </div>
      )}
      <div className={own.slots}>
        <ul>
          {slots.map((s) => (
            <li key={s.index}>
              <button type="button" className={own.slot} aria-pressed={s.index === selected} data-testid={`slot-${s.index}`} data-status={s.status} onClick={() => setSelected(s.index)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.status === "saved" && s.info.thumbnail ? <img alt="" src={s.info.thumbnail} /> : <i aria-hidden="true">{s.status === "empty" ? "+" : s.status === "saved" ? "" : "!"}</i>}
                <span>
                  <b>{slotNumber(s.index)} · {s.status === "saved" ? s.info.name || t.place(s.info.sceneId) : t[s.status]}</b>
                  {s.status === "saved" && <small>{t.place(s.info.sceneId)} · {t.duration(s.info.playedMs)}</small>}
                </span>
                {s.status === "saved" && <time dateTime={new Date(s.info.savedAt).toISOString()}>{t.date(s.info.savedAt)}</time>}
              </button>
            </li>
          ))}
        </ul>
        <form className={own.detail} onSubmit={(e) => { e.preventDefault(); if (enabled) submit(); }}>
          <h3>{t.slot(number)}</h3>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {image ? <img alt="" src={image} /> : <i aria-hidden="true" />}
          {saving && (
            <label>{t.name}
              <input type="text" maxLength={32} value={name} disabled={canSave !== true} onChange={(e) => setTyped({ index: selected, text: e.target.value })} />
            </label>
          )}
          {!saving && slot.status === "saved" && <p>{t.place(slot.info.sceneId)}<br />{t.played} · {t.duration(slot.info.playedMs)}</p>}
          <button type="submit" className={own.button} data-primary disabled={!enabled}><span>{saving ? t.saveIn(number) : t.loadFrom(number)}</span></button>
          <p role="status" className={own.message} data-error={message?.error || (saving && canSave !== true) || undefined}>{message?.text ?? (saving && canSave !== true ? canSave : "")}</p>
        </form>
      </div>
    </MenuPanel>
  );
}

// ── Ajustes ───────────────────────────────────────────────────────────────────────────────────────────────────
export function MenuSection({ title, active, children }: { title: string; /** Pestaña visible en pantallas estrechas. */ active: boolean; children: ReactNode }) {
  return <section className={own.section} data-active={active || undefined}><h3>{title}</h3>{children}</section>;
}
export function MenuTabs({ tabs, value, onChange }: { tabs: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className={`${own.tabs} ${own.narrowOnly}`} role="tablist">
      {tabs.map((tab) => <button key={tab.id} type="button" role="tab" className={own.button} aria-selected={tab.id === value} data-primary={tab.id === value || undefined} onClick={() => onChange(tab.id)}><span>{tab.label}</span></button>)}
    </div>
  );
}
export function MenuSlider({ label, value, onChange, disabled }: { label: string; value: number; onChange: (value: number) => void; disabled?: boolean }) {
  const percent = Math.round(value * 100);
  return (
    <label className={own.row}><span>{label}</span>
      <input type="range" min={0} max={100} step={5} value={percent} disabled={disabled} style={{ "--value": `${percent}%` } as React.CSSProperties} onChange={(e) => onChange(Number(e.target.value) / 100)} />
      <output>{percent}%</output>
    </label>
  );
}
export function MenuToggle({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (value: boolean) => void }) {
  return <div className={own.row}><span>{label}{note && <small>{note}</small>}</span><button type="button" role="switch" aria-checked={value} aria-label={label} className={own.toggle} onClick={() => onChange(!value)} /></div>;
}
/** Una opción entre muchas: se enseña la elegida, y dos flechas (o las del teclado) pasan a las demás. `reveals`: cambia algo de detrás del menú, que se aparta para verlo. */
export function MenuSelect<T extends string>({ label, options, value, onChange, reveals = false }: { label: string; options: readonly { id: T; label: string }[]; value: T; onChange: (value: T) => void; reveals?: boolean }) {
  const at = options.findIndex((o) => o.id === value), peek = useContext(PeekContext);
  const move = (step: number) => { peek(reveals); onChange(options[(at + step + options.length) % options.length]!.id); };
  const onKeyDown = (e: ReactKeyboardEvent) => { if (e.key === "ArrowLeft") move(-1); else if (e.key === "ArrowRight") move(1); };
  return (
    <div className={own.row} role="group" aria-label={label} data-peeking={reveals || undefined}><span>{label}</span>
      <span className={own.choice} onKeyDown={onKeyDown}>
        <button type="button" aria-label={`${label}: ${options.at(at - 1)!.label}`} onClick={() => move(-1)}>&lt;</button>
        <b role="status">{options[at]?.label}</b>
        <button type="button" aria-label={`${label}: ${options[(at + 1) % options.length]!.label}`} onClick={() => move(1)}>&gt;</button>
      </span>
    </div>
  );
}
/** Una opción entre varias. Con una sola, se enseña como dato. */
export function MenuChoice<T extends string>({ label, options, value, onChange, note }: { label: string; options: { id: T; label: string }[]; value: T; onChange?: (value: T) => void; note?: string }) {
  return (
    <div className={own.row} role="group" aria-label={label}><span>{label}{note && <small>{note}</small>}</span>
      <span className={own.choice}>
        {options.length === 1 ? <b>{options[0]!.label}</b>
          : options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange?.(o.id)}>{o.label}</button>)}
      </span>
    </div>
  );
}

// ── Avisos ────────────────────────────────────────────────────────────────────────────────────────────────────
export interface MenuQuestion { title: string; text: string; detail?: string; actions: { label: string; run: () => void; primary?: boolean; danger?: boolean }[] }

export function MenuConfirm({ question, cancelLabel, onCancel }: { question: MenuQuestion; cancelLabel: string; onCancel: () => void }) {
  return (
    <MenuPanel title={question.title} size="medium">
      <p className={own.warning}>{question.text}</p>
      {question.detail && <p className={own.note}>{question.detail}</p>}
      <div className={own.stack}>
        {question.actions.map((action) => <MenuButton key={action.label} primary={action.primary} data-danger={action.danger || undefined} onClick={action.run}>{action.label}</MenuButton>)}
        <MenuButton onClick={onCancel}>{cancelLabel}</MenuButton>
      </div>
    </MenuPanel>
  );
}
export { own as menuStyles };
