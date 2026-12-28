"use client";
// El diario de Joe: la pantalla original para leer y escribir partidas, con sus dibujos, sus zonas y sus diez páginas.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ASSETS } from "../../../demo-content/queen";
import { TEXTS } from "../../../demo-content/queen/logic/world";
import { read, type Words } from "../../../demo-content/queen/words";
import { fit, GameText } from "./GameText";
import { onPreferences, prefer, preferences, serverPreferences } from "./preferences";
import { audio } from "./sound";
import type { Strings } from "./strings";
import own from "./journal.module.css";

/** Diez páginas de diez anotaciones. */
export const PAGES = 10, PER_PAGE = 10;
const INK = "#000000", MIDDLE = 64, ROW = 13, NAME_WIDTH = 146, NAME_LENGTH = 31, LETTERS = "ABCDEFGHIJ";
/** Los textos del diario, por su número en el juego. */
const SAYS = { close: 30, giveUp: 31, write: 32, read: 33, yes: 34, no: 35 };
/** Los dibujos de sus botones. */
const PLATE = { blue: 1, blueToo: 2, orange: 3, grey: 5 }, FIRST_TAB = 6, TICK = 16, MARK = 17, SPEED_PIN = 18, VOLUME_PIN = 19, INFO = 20;
/** Las barras van de la columna 136 a la 266. */
const BAR = 130;

const box = (x: number, y: number, w?: number, h?: number): CSSProperties => ({ left: `calc(var(--px) * ${x})`, top: `calc(var(--py) * ${y})`, ...(w ? { width: `calc(var(--px) * ${w})` } : {}), ...(h ? { height: `calc(var(--py) * ${h})` } : {}) });
/** Un dibujo del diario. */
function Piece({ n, x, y, size }: { n: number; x: number; y: number; size: [number, number] }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" src={`${ASSETS}/journal/${n}.png`} style={box(x, y, ...size)} />;
}
/** Un trozo de la pantalla del diario, con sus piezas en las coordenadas originales. */
const Part = ({ of, children }: { of: "plates" | "list" | "tabs" | "sound"; children: ReactNode }) => <div className={own.part} data-part={of}><div className={own.sheet}>{children}</div></div>;
/** Una frase con su esquina en (x, y) o, con `centered`, centrada en la columna x. */
function Text({ x, y, centered, children }: { x: number; y: number; centered?: boolean; children: string }) {
  return <span className={own.text} data-centered={centered || undefined} style={box(x - (centered ? 0 : 1), y - 1)}><GameText text={children} color={INK} flat left /></span>;
}
/** Los botones de la izquierda. Los de dos palabras las llevan en dos filas. */
function Plate({ y, frame, text, onClick }: { y: number; frame: number; text: string; onClick?: () => void }) {
  const cut = text.indexOf(" "), lines: [string, number][] = cut < 0 ? [[text, 12]] : [[text.slice(0, cut), 7], [text.slice(cut + 1), 17]];
  const face: ReactNode = <><Piece n={frame} x={0} y={0} size={[64, 32]} />{lines.map(([line, at]) => <Text key={at} x={32} y={at} centered>{line}</Text>)}</>;
  return onClick ? <button type="button" className={own.plate} style={box(MIDDLE - 32, y, 64, 32)} aria-label={text} onClick={onClick}>{face}</button> : <h2 className={own.plate} style={box(MIDDLE - 32, y, 64, 32)} aria-label={text}>{face}</h2>;
}
function Tick({ label, on, zone: [x0, y0, x1, y1], at: [x, y], onChange }: { label: string; on: boolean; zone: [number, number, number, number]; at: [number, number]; onChange: (on: boolean) => void }) {
  return <>{on && <Piece n={TICK} x={x} y={y} size={[14, 8]} />}<button type="button" role="switch" className={own.zone} aria-checked={on} aria-label={label} style={box(x0, y0, x1 - x0, y1 - y0)} onClick={() => onChange(!on)} /></>;
}
function Slide({ label, value, zone, pin, frame, onChange }: { label: string; value: number; zone: number; pin: number; frame: number; onChange: (value: number) => void }) {
  return <><input type="range" className={own.slide} aria-label={label} min={0} max={100} step={5} value={Math.round(value * 100)} style={box(136, zone, BAR, 8)} onChange={(e) => onChange(Number(e.target.value) / 100)} /><Piece n={frame} x={136 + value * BAR} y={pin} size={[10, 14]} /></>;
}

/** Lo que pone en cada anotación, o `null` si está en blanco; `readable` si se puede leer. */
export interface Entry { text: string; readable: boolean }
export function Journal({ entries, suggestion, t, words, onWrite, onRead, onClose, onGiveUp }: {
  entries: (Entry | null)[]; suggestion: string; t: Strings; words: Words | null;
  /** `false` si no se ha podido guardar. */
  onWrite: (index: number, name: string) => boolean; onRead: (index: number) => void; onClose: () => void; onGiveUp: () => void;
}) {
  const [page, setPage] = useState(0), [row, setRow] = useState(0), [asking, setAsking] = useState<"read" | "write" | "giveUp" | null>(null), [name, setName] = useState(""), [info, setInfo] = useState(false), [failed, setFailed] = useState(false);
  const sound = useSyncExternalStore((l) => audio.subscribe(l), audio.getState, audio.getState), { subtitles, textSpeed } = useSyncExternalStore(onPreferences, preferences, serverPreferences);
  const index = page * PER_PAGE + row, entry = entries[index] ?? null, say = (n: number) => read(words, TEXTS.joe[n - 1]!), typing = asking === "write", voiced = !sound.voiceMuted;
  const go = (to: number) => { if (asking || info || to < 0 || to >= PAGES * PER_PAGE) return; setPage(Math.floor(to / PER_PAGE)); setRow(to % PER_PAGE); };
  const ask = (what: typeof asking) => { setFailed(false); setName(fit(entry?.readable ? entry.text : suggestion, NAME_WIDTH)); setAsking(what); };
  // Escape cierra primero lo que esté abierto encima; antes de que lo vea la capa del menú.
  const back = useRef<(() => void) | null>(null);
  useEffect(() => { back.current = asking || info ? () => { setAsking(null); setInfo(false); } : null; }, [asking, info]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && back.current) { e.stopImmediatePropagation(); e.preventDefault(); back.current(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  const yes = () => {
    if (asking === "giveUp") return onGiveUp();
    if (asking === "read") { if (entry?.readable) onRead(index); else setAsking(null); return; }
    if (!name.trim()) return setAsking(null);
    if (onWrite(index, name.trim())) onClose(); else setFailed(true);
  };
  return (
    <div className={own.journal} data-testid="queen-journal" onWheel={(e) => { if (e.deltaY) go(index + Math.sign(e.deltaY)); }}>
      <Part of="plates">{asking ? (
        <>
          <Plate y={8} frame={PLATE.grey} text={say(asking === "read" ? SAYS.read : typing ? SAYS.write : SAYS.giveUp)} />
          <Plate y={56} frame={PLATE.blue} text={say(SAYS.yes)} onClick={yes} />
          <Plate y={104} frame={PLATE.blueToo} text={say(SAYS.no)} onClick={() => setAsking(null)} />
          {failed && <span role="alert" className={own.text} data-centered style={box(MIDDLE, 144)}><GameText text={t.failed} color={INK} flat max={90} /></span>}
        </>
      ) : (
        <>
          <Plate y={8} frame={PLATE.blue} text={say(SAYS.read)} onClick={() => ask("read")} />
          <Plate y={56} frame={PLATE.blueToo} text={say(SAYS.write)} onClick={() => ask("write")} />
          <Plate y={104} frame={PLATE.blue} text={say(SAYS.close)} onClick={onClose} />
          <Plate y={152} frame={PLATE.orange} text={say(SAYS.giveUp)} onClick={() => ask("giveUp")} />
        </>
      )}</Part>
      <Part of="list">
      <Piece n={MARK} x={130} y={6 + row * ROW} size={[162, 14]} />
      {Array.from({ length: PER_PAGE }, (_, i) => {
        const n = page * PER_PAGE + i, y = 9 + i * ROW, text = typing && i === row ? name : entries[n]?.text ?? "";
        return (
          <div key={i}>
            <Text x={109} y={y + 1}>{`${n + 1}`}</Text>{text && <Text x={136} y={y}>{fit(text, NAME_WIDTH)}</Text>}
            <button type="button" className={own.zone} aria-label={`${n + 1}. ${entries[n]?.text ?? t.slots.empty}`} aria-pressed={i === row} data-testid={`journal-${i}`} disabled={asking !== null} style={box(131, 7 + i * ROW, 159, 12)} onClick={() => setRow(i)} />
          </div>
        );
      })}
      {typing && (
        <form className={own.write} style={box(131, 7 + row * ROW, 159, 12)} onSubmit={(e) => { e.preventDefault(); yes(); }}>
          {/* Lo escrito se ve con la letra del juego; el campo de verdad, encima, es transparente. */}
          <span aria-hidden="true" className={own.typed} style={box(5, 2)}><GameText text={name} color="transparent" flat left /><i /></span>
          <input autoFocus aria-label={t.slots.name} value={name} maxLength={NAME_LENGTH} onChange={(e) => setName(fit(e.target.value.replace(/[^ -~¡-ÿ]/g, ""), NAME_WIDTH))} />
        </form>
      )}
      </Part>
      <Part of="tabs">
      <Piece n={FIRST_TAB + page} x={300} y={3 + page * 15} size={[19, 15]} />
      {[...LETTERS].map((letter, i) => <button key={letter} type="button" className={own.zone} aria-label={letter} aria-pressed={i === page} disabled={asking !== null} style={box(300, 4 + i * 15, 19, 13)} onClick={() => setPage(i)} />)}
      </Part>
      <Part of="sound">{!asking && (
        <>
          <Tick label={t.voice} on={voiced} zone={[134, 155, 168, 164]} at={[158, 155]} onChange={(on) => audio.setVoiceMuted(!on)} />
          <Tick label={t.sound} on={!sound.sfxMuted} zone={[197, 155, 231, 164]} at={[221, 155]} onChange={(on) => audio.setSfxMuted(!on)} />
          <Tick label={t.subtitles} on={subtitles || !voiced} zone={[109, 168, 135, 177]} at={[125, 167]} onChange={(on) => prefer({ subtitles: on })} />
          <Slide label={t.textSpeed} value={textSpeed} zone={169} pin={164} frame={SPEED_PIN} onChange={(v) => prefer({ textSpeed: v })} />
          <Tick label={t.music} on={!sound.musicMuted} zone={[109, 181, 135, 190]} at={[125, 181]} onChange={(on) => audio.setMusicMuted(!on)} />
          <Slide label={t.musicVolume} value={sound.musicVolume} zone={182} pin={177} frame={VOLUME_PIN} onChange={(v) => audio.setMusicVolume(v)} />
          <button type="button" className={own.zone} aria-label={t.about} style={box(273, 146, 22, 43)} onClick={() => setInfo(true)} />
        </>
      )}</Part>
      {info && (
        <button type="button" autoFocus className={own.info} aria-label={t.back} onClick={() => setInfo(false)}>
          <Piece n={INFO} x={72} y={21} size={[170, 152]} />
          <Text x={157} y={132} centered>PC CD-ROM</Text><Text x={157} y={144} centered>{t.edition}</Text><Text x={157} y={156} centered>Version M.10</Text>
        </button>
      )}
    </div>
  );
}
