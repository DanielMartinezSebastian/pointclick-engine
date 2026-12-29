"use client";
// Los textos de debajo de la sala: la orden que se está montando y las respuestas de una conversación.
import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { Option } from "../../../demo-content/queen/logic/talk";
import { read, type Words } from "../../../demo-content/queen/words";
import { wrapBitmapText } from "@pointclick-engine/engine-core/advanced";
import { useChoiceKeys } from "@pointclick-engine/engine-renderer-r3f";
import { GameText, ROW, useFont } from "./GameText";
import own from "./queen.module.css";

/** El píxel del juego es más alto que ancho. */
const TALL = 1.2, COLUMNS = 320;
/** Lo que mide como mucho una columna de letra en un móvil en vertical (px CSS): la del juego sería diminuta. */
const PHONE_LETTER = 2, PHONE = "(orientation: portrait) and (max-width: 700px)";
/** Filas de borde de cada texto, y las que separan una respuesta de la siguiente. */
const BORDER = 2, GAP = 1;

interface Box { width: number; height: number; dpr: number; phone: boolean }
function useBox(ref: RefObject<HTMLElement | null>): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const style = getComputedStyle(el), next = { width: el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), height: el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom), dpr: window.devicePixelRatio || 1, phone: matchMedia(PHONE).matches };
      setBox((old) => (old && old.width === next.width && old.height === next.height && old.dpr === next.dpr && old.phone === next.phone ? old : next));
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el); measure();
    return () => watch.disconnect();
  }, [ref]);
  return box;
}

/**
 * El tamaño de la letra: el mayor con el que `texts` caben en el hueco. Cada píxel suyo ocupa un número entero de píxeles de la
 * pantalla, para que todos los trazos salgan iguales. `null`, si aún no se sabe.
 */
function useLetter(ref: RefObject<HTMLElement | null>, texts: string[]): { columns: number; style: CSSProperties } | null {
  const box = useBox(ref), font = useFont();
  if (!box || !font || !box.width) return null;
  const { width, height, dpr, phone } = box, largest = Math.max(1, Math.round((phone ? PHONE_LETTER : (width + 1) / COLUMNS) * dpr)), smallest = Math.max(1, Math.min(largest, Math.ceil(dpr)));
  let across = largest, columns = 0, down = 0;
  for (; ; across--) {
    columns = Math.floor((width * dpr) / across) - BORDER;
    const rows = texts.reduce((sum, text) => sum + wrapBitmapText(font, text, columns).length * ROW + BORDER + GAP, 0), fits = (tall: number) => (rows * tall) / dpr <= height;
    down = Math.max(1, Math.round(across * TALL));
    // Antes que achicar la letra, un poco más baja.
    if (!fits(down) && fits(across)) down = across;
    if (across <= smallest || fits(down)) break;
  }
  return { columns, style: { "--px": `${across / dpr}px`, "--py": `${down / dpr}px` } as CSSProperties };
}

export function Command({ text, color }: { text: string; color: string }) {
  const ref = useRef<HTMLParagraphElement>(null), letter = useLetter(ref, [text]);
  return <p ref={ref} className={own.command} data-testid="queen-command" aria-label={text}>{letter && <span style={letter.style}><GameText text={text} color={color} max={letter.columns} /></span>}</p>;
}

/** Las respuestas ocupan también la línea de la orden, como en el original, y se reparten el alto. La señalada se enciende con el color de Joe. */
export function Answers({ options, words, ink, enabled, onAnswer }: { options: Option[]; words: Words | null; ink: { answer: string; pointed: string }; /** Con un menú delante, el teclado es suyo. */ enabled: boolean; onAnswer: (index: number) => void }) {
  const ref = useRef<HTMLDivElement>(null), said = options.map(({ text }) => read(words, text.split("*")[0]!)), letter = useLetter(ref, said), [pointed, setPointed] = useChoiceKeys(options, onAnswer, { enabled });
  return (
    <div ref={ref} className={own.answers}>
      <ul data-testid="queen-answers" style={letter?.style}>
        {options.map(({ index }, i) => <li key={index}><button type="button" aria-label={said[i]} onPointerEnter={() => setPointed(i)} onPointerDown={() => setPointed(i)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setPointed(i); }} onClick={() => onAnswer(index)}>{letter && <GameText text={said[i]!} color={i === pointed ? ink.pointed : ink.answer} max={letter.columns} left />}</button></li>)}
      </ul>
    </div>
  );
}
