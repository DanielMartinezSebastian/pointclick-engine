"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getPauseState, getWorldState } from "@pointclick-engine/engine-core";
import { lincTerminal } from "../../../demo-content/bass-full/sky/terminal";
import { useStrings } from "../bass-ref/lang";
import { offerHelp } from "../bass-ref/helpTips";
import { loadBassFont, renderBassText, type BassFont } from "../bass-ref/bassText";
import own from "./linc.module.css";

// Cajas de ratón de la pantalla 101 (x, y, ancho, alto en píxeles del juego) y su tecla.
const KEYS: [number, number, number, number, number][] = [[291, 83, 18, 20, 0], [240, 83, 18, 20, 1], [257, 83, 18, 20, 2], [274, 83, 18, 20, 3], [240, 63, 18, 20, 4], [257, 63, 18, 20, 5], [274, 63, 18, 20, 6], [239, 43, 18, 20, 7], [257, 43, 18, 20, 8], [274, 43, 18, 20, 9]];
const pct = (n: number, of: number) => `${(n / of) * 100}%`;

function Line({ font, text, x, y }: { font: BassFont; text: string; x: number; y: number }) {
  const block = useMemo(() => renderBassText(font, text, 220, "#7fd6a0", "left").canvas, [font, text]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={text} src={useMemo(() => block.toDataURL(), [block])} style={{ left: pct(x, 320), top: pct(y, 200), width: pct(block.width, 320), height: pct(block.height, 200) }} />;
}

function Paragraph({ font, text }: { font: BassFont; text: string }) {
  const block = useMemo(() => renderBassText(font, text, 150, "#d8c8ff", "left").canvas, [font, text]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={text} src={useMemo(() => block.toDataURL(), [block])} style={{ width: pct(block.width, 160) }} />;
}

function Credit({ font, text }: { font: BassFont; text: string }) {
  const block = useMemo(() => renderBassText(font, text, 248, "#ffffff", "center").canvas, [font, text]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={text} src={useMemo(() => block.toDataURL(), [block])} style={{ width: pct(block.width, 320) }} />;
}

/** Terminal de LINC: cubre el juego mientras su guion está abierto. Se maneja con el ratón o con el teclado numérico. */
export default function LincTerminal({ texts }: { texts: (id: number) => string }) {
  const state = useSyncExternalStore(lincTerminal.subscribe, lincTerminal.get, lincTerminal.get);
  const t = useStrings();
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); lincTerminal.setTyping(() => Boolean(getWorldState().flags["v.enter_digits"])); }, []);
  const help = state.open ? "terminal" : state.sheet ? "sheet" : state.back ? "peek" : null;
  useEffect(() => { offerHelp(help); return () => offerHelp(null); }, [help]);
  useEffect(() => {
    if (!state.open) return;
    const onKey = (e: KeyboardEvent) => { if (getPauseState().paused) return; if (e.key === "Escape") lincTerminal.cancel(); else if (/^[0-9]$/.test(e.key)) lincTerminal.press(Number(e.key)); else return; e.preventDefault(); e.stopPropagation(); };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [state.open]);
  if (!state.open && state.back) return <button type="button" className={own.sheet} data-page-cursor data-testid="bass-look" aria-label={t.stopLooking} onPointerDown={(e) => e.stopPropagation()} onClick={state.back} />;
  if (!state.open && state.credits.length) return (
    <div className={own.credits} data-testid="bass-credits">{font && state.credits.map((id, i) => (id ? <Credit key={i} font={font} text={texts(id)} /> : null))}</div>
  );
  if (!state.open && state.sheet) return (
    <button type="button" className={own.sheet} data-page-cursor data-testid="linc-sheet" aria-label={t.closeSheet} onPointerDown={(e) => e.stopPropagation()} onClick={() => lincTerminal.window(null)}>
      <span className={own.window}>{font && state.sheet.map((id) => <Paragraph key={id} font={font} text={texts(id)} />)}</span>
    </button>
  );
  if (!state.open) return null;
  return (
    <div className={own.terminal} data-page-cursor data-testid="linc-terminal" onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" className={own.screen} src="/assets/demos/bass-full/s101.png" />
      {font && state.lines.map(({ pos, text }) => <Line key={pos} font={font} text={texts(text)} x={pos < 20 ? 24 : pos - 128} y={pos < 20 ? 34 + 13 * pos : 78} />)}
      {KEYS.map(([x, y, w, h, key]) => <button key={key} type="button" aria-label={`${t.key} ${key}`} style={{ left: pct(x, 320), top: pct(y, 200), width: pct(w, 320), height: pct(h, 200) }} onClick={() => lincTerminal.press(key)} />)}
      <button type="button" aria-label={t.exitTerminal} style={{ left: pct(291, 320), top: pct(43, 200), width: pct(15, 320), height: pct(40, 200) }} onClick={() => lincTerminal.cancel()} />
    </div>
  );
}
