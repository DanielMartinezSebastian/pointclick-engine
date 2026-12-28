"use client";
import { useEffect, useRef } from "react";
import { BassLabel } from "../demos/bass-ref/BassLabel";
import { JOEY_LINES, LANGS, setLang, useJoey } from "./voice";
import { ART, FOSTER, JOEY, Walker, clamp, loop, place, reduced, sheet, toRoom } from "./walker";
import own from "./landing.module.css";

const JOEY_AT = 64, FOSTER_AT = 148, Y = 82;

/** Joey habla junto a los controles: cada frase se oye con su voz original y se lee en el idioma elegido. Foster lo escucha. */
export default function Voices() {
  const joey = useJoey(), stage = useRef<HTMLDivElement>(null), joeyEl = useRef<HTMLDivElement>(null), fosterEl = useRef<HTMLDivElement>(null), bubble = useRef<HTMLDivElement>(null);
  const look = useRef<number | null>(null), talking = useRef(false), j = useRef(new Walker(-30, Y, JOEY, 52)), f = useRef(new Walker(350, Y));
  useEffect(() => { talking.current = joey.speaking; }, [joey.speaking]);

  useEffect(() => {
    const pal = j.current, me = f.current;
    // Entran andando cuando se llega a la sección.
    if (reduced()) { pal.x = JOEY_AT; me.x = FOSTER_AT; } else { pal.go([[JOEY_AT, Y]]); me.go([[FOSTER_AT, Y]]); }
    const move = (e: PointerEvent) => { look.current = toRoom(e, stage.current!.getBoundingClientRect())[0]; };
    addEventListener("pointermove", move, { passive: true });
    const stop = loop(stage.current!, (dt, time) => {
      if (!joeyEl.current || !fosterEl.current) return;
      pal.update(dt); me.update(dt);
      // Mientras habla se miran; si no, miran hacia donde esté el puntero (a la derecha, los controles).
      const gaze = (who: Walker) => (talking.current ? Math.sign((who === pal ? me.x : pal.x) - who.x) : look.current === null || Math.abs(look.current - who.x) < 16 ? 0 : Math.sign(look.current - who.x));
      place(joeyEl.current, JOEY, pal.x, pal.y, pal.frame(time, gaze(pal)));
      place(fosterEl.current, FOSTER, me.x, me.y, me.frame(time, gaze(me)));
      if (bubble.current) bubble.current.style.left = `${(clamp(pal.x + 20, 80, 240) / 320) * 100}%`;
    });
    return () => { stop(); removeEventListener("pointermove", move); };
  }, []);

  return (
    <div className={own.voices}>
      <div className={own.voiceScene}>
        <div ref={stage} className={own.stage} data-speaking={joey.speaking || undefined}
          onPointerDown={(e) => { const [x] = toRoom(e, stage.current!.getBoundingClientRect()); if (Math.abs(x - j.current.x) < 22) joey.say(); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src={`${ART}/walkway.webp`} width={320} height={192} />
          <div ref={joeyEl} className={`${own.actor} ${own.talker}`} style={{ ...sheet(JOEY), left: "-20%" }} />
          <div ref={fosterEl} className={own.actor} style={{ ...sheet(FOSTER), left: "120%" }} />
          <div ref={bubble} className={own.bubble} style={{ top: "26%" }} data-on={!!joey.text || undefined} aria-live="polite">
            {joey.text && <BassLabel key={joey.text} text={joey.text} maxWidth={150} scale={null} align="center" color="#7fe0d4" />}
          </div>
        </div>
        <div className={own.voiceBar} data-speaking={joey.speaking || undefined} aria-hidden="true">
          <i key={`${joey.at}-${joey.speaking}`} style={{ animationDuration: `${joey.seconds || 1}s` }} />
          <span>{joey.line ? `Voz original · ${joey.seconds ? joey.seconds.toFixed(1).replace(".", ",") : "…"} s` : "Pulsa a Joey"}</span>
        </div>
      </div>
      <div className={own.voiceUi}>
        <div className={own.langButtons} role="group" aria-label="Idioma del texto">
          {LANGS.map(([id, name]) => <button key={id} type="button" lang={id} aria-pressed={joey.lang === id} onClick={() => setLang(id)}>{name}</button>)}
        </div>
        <ul className={own.choices} aria-label="Frases de Joey">
          {JOEY_LINES.map(({ id, text }, i) => (
            <li key={id}><button type="button" lang={joey.lang} aria-pressed={joey.at === i} onClick={() => joey.say(i)}><span aria-hidden="true">{joey.at === i && joey.speaking ? "♪" : "▶"}</span>{text[joey.lang]}</button></li>
          ))}
        </ul>
        <p className={own.note}>Las voces son las de 1994, en inglés, en todos los idiomas. El texto cambia al momento, también mientras suena.</p>
      </div>
    </div>
  );
}
