"use client";
import { useRef, useState } from "react";
import Button from "trama-ui/Button";
import { BassLabel } from "../demos/bass-ref/BassLabel";
import own from "./landing.module.css";

/** La misma frase del juego en sus siete traducciones oficiales. */
const LINES = [
  ["es", "Español", "Un CHICO con un IMPERMEABLE que lleva un ANCLA..."], ["en", "English", "A GUY in a RUBBER RAINCOAT carrying an ANCHOR..."],
  ["fr", "Français", "Un MEC avec un IMPERMEABLE, qui porte une ANCRE..."], ["de", "Deutsch", "Ein TYP in einem REGENMANTEL aus GUMMI, der einen ANKER trägt..."],
  ["it", "Italiano", "Uno strano tipo con un IMPERMEABILE di GOMMA che si porta dietro un’ANCORA..."], ["pt", "Português", "Um TIPO com um IMPERMEÁVEL DE BORRACHA carregando uma ANCORA..."],
  ["sv", "Svenska", "En KILLE i REGNKAPPA som bär på ett ANKARE..."],
] as const;

export default function Languages() {
  const [at, setAt] = useState(0), [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const listen = () => {
    const voice = (audio.current ??= new Audio("/assets/landing/bass/line.mp3"));
    voice.onended = () => setPlaying(false);
    voice.currentTime = 0;
    setPlaying(true);
    voice.play().catch(() => setPlaying(false));
  };
  const [lang, , text] = LINES[at]!;
  return (
    <div className={own.languages}>
      <div className={own.line} lang={lang} aria-live="polite"><BassLabel key={lang} text={text} maxWidth={210} scale={null} align="center" color="#c7b6b6" /></div>
      <div className={own.langButtons} role="group" aria-label="Idioma de la frase">
        {LINES.map(([id, name], i) => <button key={id} type="button" lang={id} aria-pressed={i === at} onClick={() => setAt(i)}>{name}</button>)}
      </div>
      <Button label={playing ? "Sonando…" : "Oír la voz original"} emphasis="outline" onClick={listen} disabled={playing} />
    </div>
  );
}
