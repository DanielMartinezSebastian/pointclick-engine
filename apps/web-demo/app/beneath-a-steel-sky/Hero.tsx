"use client";
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import Button from "trama-ui/Button";
import { BassLabel } from "../demos/bass-ref/BassLabel";
import { useJoey } from "./voice";
import { ART, FOSTER, JOEY, WALK, Walker, clamp, follow, loop, place, reduced, sheet, toRoom, type Pt } from "./walker";
import own from "./landing.module.css";

const { left: LEFT, right: RIGHT, back: BACK, front: FRONT, gap: GAP } = WALK, HOME: Pt = [92, 82];

/** La portada: la primera sala del juego, entera. Foster anda hasta donde se pulsa, Joey lo sigue y habla si se le pulsa, y los botones de la página los mueven. */
export default function Hero({ play, code }: { play: string; code: string }) {
  const stage = useRef<HTMLDivElement>(null), foster = useRef<HTMLDivElement>(null), joey = useRef<HTMLDivElement>(null), bubble = useRef<HTMLDivElement>(null);
  const goal = useRef<Pt>(HOME), look = useRef<number | null>(null), me = useRef(new Walker(-12, 80)), pal = useRef(new Walker(-40, 80, JOEY, 48));
  const joeySays = useJoey();

  useEffect(() => {
    const f = me.current, j = pal.current;
    if (reduced()) { f.x = HOME[0]; f.y = HOME[1]; j.x = f.x + GAP; }
    f.go([goal.current]);
    return loop(stage.current!, (dt, time) => {
      if (!foster.current || !joey.current) return;
      f.update(dt);
      follow(j, f, GAP, [LEFT - 8, RIGHT + 6]);
      j.update(dt); j.y = clamp(f.y + 3, BACK, FRONT + 3);
      // Quieto, cada uno mira hacia donde está el puntero; si está cerca, de frente.
      const gaze = (who: Walker) => (look.current === null || Math.abs(look.current - who.x) < 18 ? 0 : Math.sign(look.current - who.x));
      place(foster.current, FOSTER, f.x, f.y, f.frame(time, gaze(f)));
      place(joey.current, JOEY, j.x, j.y, j.frame(time, gaze(j)));
      if (bubble.current) bubble.current.style.left = `${(clamp(j.x, 70, 250) / 320) * 100}%`;
    });
  }, []);

  const go = (x: number, y: number) => { goal.current = [clamp(x, LEFT, RIGHT), clamp(y, BACK, FRONT)]; me.current.go([goal.current]); };
  const onPointer = (e: PointerEvent) => {
    const [x, y] = toRoom(e, stage.current!.getBoundingClientRect()), j = pal.current;
    if (Math.abs(x - j.x) < 14 && y > j.y - JOEY.h - 4 && y < j.y + 6) joeySays.say(); else go(x, y);
  };
  const onMove = (e: PointerEvent) => { look.current = toRoom(e, stage.current!.getBoundingClientRect())[0]; };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -28 : e.key === "ArrowRight" ? 28 : 0;
    if (step) { e.preventDefault(); go(goal.current[0] + step, goal.current[1]); }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); joeySays.say(); }
  };
  // Los botones de la página los mueven: hacia «Jugar» se va a la puerta, hacia «Ver cómo está hecho» se acerca.
  const home = () => go(HOME[0], HOME[1]);

  return (
    <header className={own.hero} onPointerMove={onMove} onPointerLeave={() => { look.current = null; }}>
      <div className={own.scene}>
        <div ref={stage} className={own.stage} tabIndex={0} role="group" aria-label="La pasarela del juego. Pulsa en ella, o usa las flechas, y Foster irá hacia allí. Pulsa a Joey, o Intro, y habla." onPointerDown={onPointer} onKeyDown={onKey}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src={`${ART}/walkway.webp`} width={320} height={192} />
          <div ref={joey} className={own.actor} style={{ ...sheet(JOEY), left: "-20%" }} data-speaking={joeySays.speaking || undefined} />
          <div ref={foster} className={own.actor} style={{ ...sheet(FOSTER), left: "-20%" }} />
          <div ref={bubble} className={own.bubble} style={{ top: "24%" }} data-on={joeySays.speaking || undefined} aria-live="polite">
            {joeySays.text && <BassLabel key={joeySays.text} text={joeySays.text} maxWidth={150} scale={null} align="center" color="#7fe0d4" />}
          </div>
        </div>
        <p className={own.hint}>Pulsa en la pasarela. Pulsa a Joey.</p>
      </div>
      <div className={own.heroText}>
        <p className={own.kicker}>Beneath a Steel Sky · Revolution Software, 1994</p>
        <h1>Una aventura de 1994, entera en tu navegador</h1>
        <p className={own.lead}>Con sus voces, en siete idiomas y también en el móvil. Sin instalar nada. Pulsa en la pasarela: ya estás jugando.</p>
        <div className={own.actions}>
          <span onPointerEnter={() => go(RIGHT, HOME[1])} onFocus={() => go(RIGHT, HOME[1])} onPointerLeave={home} onBlur={home}><Button label="Jugar gratis" size="lg" href={play} glyph="▶" glyphPosition="start" /></span>
          <a className={own.link} href="#por-dentro" onPointerEnter={() => go(52, FRONT)} onFocus={() => go(52, FRONT)} onPointerLeave={home} onBlur={home}>Ver cómo está hecho</a>
          <a className={own.link} href={code}>Código del motor</a>
        </div>
      </div>
    </header>
  );
}
