"use client";
// The controls that the windows share.
import { useState } from "react";
import { PATTERNS, type Settings } from "../pixel/settings";
import { SECTIONS, type Field } from "../editor/fields";
import type { Piece } from "../stage/stage";
import { useWords } from "./words";

export const Range = ({ label, value, min, max, step = 1, unit = "", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (value: number) => void }) => (
  <label className="pce-studio-range"><span>{label}</span><input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /><output>{Math.round(value * 100) / 100}{unit}</output></label>
);
export const Check = ({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) => <label className="pce-studio-check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
export const Pick = ({ label, value, options, first, onChange }: { label: string; value: string; options: readonly { id: string; label: string }[]; /** What is read when none is chosen. */ first?: string; onChange: (value: string) => void }) => (
  <label className="pce-studio-pick"><span>{label}</span><select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{first !== undefined && <option value="">{first}</option>}{options.map(({ id, label: name }) => <option key={id} value={id}>{name}</option>)}</select></label>
);
export const Colour = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => <label className="pce-studio-pick"><span>{label}</span><input type="color" aria-label={label} value={/^#[\da-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} /></label>;
/** Taken when it is finished writing. */
export function Written({ label, value, onChange, long = false }: { label: string; value: string; onChange: (value: string) => void; long?: boolean }) {
  const props = { key: value, defaultValue: value, "aria-label": label, spellCheck: false, onBlur: (e: { target: { value: string } }) => { if (e.target.value !== value) onChange(e.target.value); } };
  return long ? <textarea {...props} key={props.key} rows={Math.min(6, 1 + Math.ceil(value.length / 34))} /> : <input type="text" {...props} key={props.key} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />;
}
export const Measure = ({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) => <input key={value} type="number" step="any" aria-label={label} defaultValue={value} onBlur={(e) => { const n = Number(e.target.value); if (e.target.value !== "" && Number.isFinite(n) && n !== value) onChange(n); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />;

/** One value of the game, whatever it is: a colour, a text, a number, yes or no, or a few numbers in a row. `null`, it is something to go into. */
export function Value({ label, value, onChange }: { label: string; value: unknown; onChange: (value: unknown) => void }) {
  if (typeof value === "boolean") return <input type="checkbox" aria-label={label} checked={value} onChange={(e) => onChange(e.target.checked)} />;
  if (typeof value === "number") return <Measure label={label} value={value} onChange={onChange} />;
  if (typeof value === "string") return /^#[\da-f]{6}$/i.test(value) ? <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} /> : <Written label={label} value={value} long={value.length > 26} onChange={onChange} />;
  if (Array.isArray(value) && value.length > 0 && value.length < 5 && value.every((one) => typeof one === "number")) return <span className="pce-studio-row">{(value as number[]).map((one, i) => <Measure key={i} label={`${label} ${i + 1}`} value={one} onChange={(n) => onChange(value.map((old: number, j) => (i === j ? n : old)))} />)}</span>;
  return null;
}
export const single = (value: unknown): boolean => value === null || typeof value !== "object" || (Array.isArray(value) && value.length > 0 && value.length < 5 && value.every((one) => typeof one === "number"));

/** Every control of the pixel engine that does something in this piece, in sections that fold. */
export function PixelControls({ piece, draw, palette }: { piece: Piece; draw: (settings: Partial<Settings>) => void; /** After the colours. */ palette: React.ReactNode }) {
  const t = useWords(), { settings } = piece;
  const control = (field: Field) => {
    const label = t(field.label), set = (value: unknown) => draw({ [field.key]: value } as Partial<Settings>);
    if (field.kind === "range") return <Range key={field.key} label={label} min={field.min} max={field.max} step={field.step} unit={field.unit ?? ""} value={settings[field.key]} onChange={set} />;
    if (field.kind === "check") return <Check key={field.key} label={label} value={settings[field.key]} onChange={set} />;
    if (field.kind === "colour") return <Colour key={field.key} label={label} value={settings[field.key]} onChange={set} />;
    return <Pick key={field.key} label={label} value={String(settings[field.key])} options={Object.entries(field.options).map(([id, name]) => ({ id, label: t(name) }))} onChange={(value) => set(typeof settings[field.key] === "number" ? Number(value) : value)} />;
  };
  return <>{SECTIONS.filter(({ when }) => !when || when(piece)).map((section) => {
    const fields = section.fields.filter(({ when }) => !when || when(piece)); if (!fields.length) return null;
    return <details key={section.id} open={section.open} className="pce-studio-section"><summary>{t(section.label)}</summary>
      {fields.map(control)}{section.id === "colour" && palette}
      {section.id === "dither" && settings.dither && settings.pattern === "custom" && <div className="pce-studio-pattern" role="group" aria-label={t(PATTERNS.custom)}>{settings.customPattern.map((on, i) => <button key={i} type="button" aria-label={`${Math.floor(i / 4) + 1}, ${(i % 4) + 1}`} aria-pressed={Boolean(on)} onClick={() => draw({ customPattern: settings.customPattern.map((one, j) => (i === j ? 1 - one : one)) })} />)}</div>}
    </details>;
  })}</>;
}

/** The colours it is drawn with: they are changed one by one, taken from the model, or written. */
export function PaletteEditor({ colours, onColours, onOwn, onRoom, chosen, onChoose }: { colours: readonly string[]; onColours: (colours: string[]) => void; onOwn: (count: number) => void; onRoom?: () => void; /** The one that paints. */ chosen?: string; onChoose?: (colour: string) => void }) {
  const t = useWords(), [draft, setDraft] = useState<string | null>(null), [wrong, setWrong] = useState("");
  const take = () => { const list = (draft ?? "").trim().split(/[\s,;]+/).filter(Boolean).map((one) => (one.startsWith("#") ? one : `#${one}`).toLowerCase()); if (list.length < 2 || list.length > 64 || list.some((one) => !/^#[\da-f]{6}$/.test(one))) { setWrong(t("Entre 2 y 64 colores, como #172038.")); return; } setWrong(""); setDraft(null); onColours([...new Set(list)]); };
  return <>
    <div className="pce-studio-swatches" role="group" aria-label={t("Colores de la paleta")}>{colours.map((colour, i) => <span key={`${i} ${colour}`} data-on={colour === chosen || undefined}>
      {onChoose && <button type="button" title={colour} aria-label={`${t("Pintar con")} ${colour}`} aria-pressed={colour === chosen} style={{ background: colour }} onClick={() => onChoose(colour)} />}
      {!onChoose && <input type="color" title={colour} aria-label={`${t("Color")} ${i + 1}`} defaultValue={colour} onBlur={(e) => { if (e.target.value !== colour) onColours(colours.map((one, j) => (i === j ? e.target.value : one))); }} onChange={(e) => { const { value } = e.target; if (value !== colour) onColours(colours.map((one, j) => (i === j ? value : one))); }} />}
    </span>)}</div>
    {!onChoose && <>
      <div className="pce-studio-four" role="group" aria-label={t("Sacar sus propios colores")}>{[8, 16, 32, 48].map((n) => <button key={n} type="button" title={t("Sacar sus propios colores")} onClick={() => onOwn(n)}>{n}</button>)}</div>
      <p>{t("Tantos colores, sacados de la pieza.")}</p>
      <div className="pce-studio-two">{onRoom && <button type="button" onClick={onRoom}>{t("Los de esta sala")}</button>}<button type="button" onClick={() => { setWrong(""); setDraft(draft === null ? colours.join(" ") : null); }}>{t("Escribirlos")}</button></div>
      {draft !== null && <><textarea rows={4} aria-label={t("Colores de la paleta")} value={draft} spellCheck={false} onChange={(e) => setDraft(e.target.value)} />{wrong && <p role="alert">{wrong}</p>}<button type="button" onClick={take}>{t("Usar estos")}</button></>}
    </>}
  </>;
}
