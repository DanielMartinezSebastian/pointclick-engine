"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import Button from "trama-ui/Button";
import PinnedSection from "trama-ui/PinnedSection";
import { usePinStep } from "./usePin";
import { ART, FOSTER, JOEY, WALK, Floor, Walker, clamp, follow, loop, place, reduced, sheet, toRoom, type Actor } from "./walker";
import own from "./landing.module.css";

const { left: LEFT, right: RIGHT, back: BACK, front: FRONT, gap: GAP } = WALK;
const FLOOR = new Floor([[LEFT, BACK], [RIGHT, BACK], [RIGHT, FRONT], [LEFT, FRONT]]);

const STEPS = [
  { name: "La tira", title: "Foster son 23 dibujos", text: "Diez para andar hacia el oeste, diez hacia el este y tres de pie. No hay vídeo: el motor enseña un dibujo detrás de otro, doce veces y media por segundo, mientras desliza a Foster por el suelo." },
  { name: "Mirar", title: "Mirar también es un dibujo", text: "Quieto, Foster mira hacia donde estés tú. Son tres dibujos más: de frente, al oeste y al este. Mueve el puntero por la sala, o pasa por encima de la tira: cada dibujo se queda en pantalla mientras lo señalas." },
  { name: "Los píxeles", title: "Los píxeles no eran cuadrados", text: "El juego dibuja 320 × 200 puntos para una pantalla de 4:3, así que cada píxel era un poco más alto que ancho. Mostrarlos cuadrados, como hace un navegador por defecto, aplasta a todo el mundo. El motor los estira como los estiraba el monitor." },
  { name: "Joey", title: "Joey no sigue un guion", text: "Se coloca a 34 píxeles de Foster y, si se queda 8 más atrás, echa a rodar. Cuando llega, se para. Con eso basta para que parezca que lo acompaña. Pulsa en la pasarela y mira cómo se queda atrás." },
] as const;

const frameName = (actor: Actor, i: number) => (i >= actor.count - actor.still.length ? ["de frente", "mirando al oeste", "mirando al este"][i - (actor.count - actor.still.length)] : `andando al ${i < actor.steps ? "oeste" : "este"}`);

/** Un personaje por dentro: su tira de dibujos, cómo mira, por qué se estira y cómo lo acompaña otro. */
export default function SpriteStory() {
  const wrap = useRef<HTMLDivElement>(null), step = usePinStep(wrap, STEPS.length);
  const stage = useRef<HTMLDivElement>(null), foster = useRef<HTMLDivElement>(null), joey = useRef<HTMLDivElement>(null), gap = useRef<HTMLDivElement>(null);
  const cells = useRef<(HTMLElement | null)[]>([]), lit = useRef<number | null>(null);
  const live = useRef({ step, square: false }), look = useRef<number | null>(null), forced = useRef<number | null>(null), me = useRef(new Walker(LEFT, 80)), pal = useRef(new Walker(LEFT - 40, 80, JOEY, 48));
  const [square, setSquare] = useState(false), note = useRef<HTMLParagraphElement>(null);
  useEffect(() => { live.current = { step, square }; });

  useEffect(() => {
    const f = me.current, j = pal.current;
    let dir = 1, idle = 0;
    return loop(stage.current!, (dt, time) => {
      if (!foster.current || !joey.current) return;
      const at = live.current.step;
      if (at === 0 && !f.path.length) { f.go([[dir > 0 ? RIGHT : LEFT, 80]]); dir = -dir; }
      if (at === 1 && f.path.length) f.stop();
      if (at >= 2 && !f.path.length && (idle += dt) > 3 && !reduced()) { idle = 0; f.go(FLOOR.path([f.x, f.y], FLOOR.random(BACK, FRONT))); }
      f.update(dt);
      if (at === 3) { follow(j, f, GAP, [LEFT - 8, RIGHT + 6]); j.update(dt); j.y = clamp(f.y + 3, BACK, FRONT + 3); } else { j.stop(); j.x += (LEFT - 40 - j.x) * Math.min(1, dt * 2); }
      const gaze = (who: Walker) => (look.current === null || Math.abs(look.current - who.x) < 16 ? 0 : Math.sign(look.current - who.x));
      const ff = forced.current ?? (at === 1 ? FOSTER.still[gaze(f) === 0 ? 0 : gaze(f) < 0 ? 1 : 2]! : f.frame(time, gaze(f)));
      place(foster.current, FOSTER, f.x, f.y, ff);
      place(joey.current, JOEY, j.x, j.y, j.frame(time, gaze(j)));
      if (gap.current) { gap.current.style.left = `${((Math.min(f.x, j.x) + (f.x < j.x ? 0 : JOEY.w / 2 - 2)) / 320) * 100}%`; gap.current.style.width = `${(Math.abs(f.x - j.x) / 320) * 100}%`; gap.current.style.top = `${((f.y + 3) / 192) * 100}%`; }
      if (lit.current !== ff) {
        cells.current[lit.current ?? -1]?.removeAttribute("data-on");
        cells.current[ff]?.setAttribute("data-on", "");
        lit.current = ff;
        if (note.current) note.current.textContent = `Dibujo ${ff + 1} de ${FOSTER.count} · ${frameName(FOSTER, ff)}`;
      }
    });
  }, []);

  const onPointer = (e: PointerEvent) => {
    if (live.current.step < 2) return;
    const [x, y] = toRoom(e, stage.current!.getBoundingClientRect());
    me.current.go(FLOOR.path([me.current.x, me.current.y], [clamp(x, LEFT, RIGHT), clamp(y, BACK, FRONT)]));
  };
  const now = STEPS[step]!;
  return (
    <div ref={wrap} className={own.pinWrap} style={{ "--steps": STEPS.length } as never}>
      {STEPS.map(({ name: label }, i) => <i key={label} id={`personaje-${i}`} className={own.pinMark} style={{ "--at": i } as never} aria-hidden="true" />)}
      <PinnedSection length={STEPS.length - 1} steps={STEPS.length}>
        <div className={`${own.story} ${own.storyFlip}`}>
          <div className={own.storyText}>
            <p className={own.chapter}>Capítulo 2 · Un personaje <span>{step + 1} / {STEPS.length}</span></p>
            <h3 key={step}>{now.title}</h3>
            <p key={`t${step}`} className={own.swap}>{now.text}</p>
            <div className={own.controls}>
              {step === 2 && <Button label={square ? "Estirar como en 1994" : "Píxeles cuadrados"} emphasis="outline" onClick={() => setSquare(!square)} />}
            </div>
            <ol className={own.ticks} aria-label="Pasos">
              {STEPS.map(({ name: label }, i) => <li key={label}><a href={`#personaje-${i}`} aria-current={i === step || undefined}>{label}</a></li>)}
            </ol>
          </div>
          <div className={`${own.storyStage} ${own.spStage}`}>
            <div className={own.spView} data-square={square || undefined}>
              <div ref={stage} className={own.stage} tabIndex={0} role="group" aria-label="La pasarela del juego" onPointerDown={onPointer}
                onPointerMove={(e) => { look.current = toRoom(e, stage.current!.getBoundingClientRect())[0]; }} onPointerLeave={() => { look.current = null; }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="" src={`${ART}/walkway.webp`} width={320} height={192} />
                <div ref={gap} className={own.gap} data-on={step === 3 || undefined}><span>{GAP} px</span></div>
                <div ref={joey} className={own.actor} style={{ ...sheet(JOEY), left: "-20%" }} />
                <div ref={foster} className={own.actor} style={{ ...sheet(FOSTER), left: "-20%" }} />
              </div>
            </div>
            <div className={own.sheets}>
              {[FOSTER, JOEY].map((actor) => (
                <div key={actor.id} className={own.sheet} data-actor={actor.id} data-dim={(actor === JOEY && step !== 3) || undefined} onPointerLeave={() => { forced.current = null; }}>
                  {Array.from({ length: actor.count }, (_, i) => (
                    <i key={i} ref={actor === FOSTER ? (el) => { cells.current[i] = el; } : undefined} title={frameName(actor, i)}
                      style={{ aspectRatio: `${actor.w} / ${actor.h}`, backgroundImage: `url(${ART}/${actor.id}.webp)`, backgroundSize: `${actor.count * 100}% 100%`, backgroundPositionX: `${(i / (actor.count - 1)) * 100}%` } as CSSProperties}
                      onPointerEnter={() => { if (actor === FOSTER) { forced.current = i; me.current.stop(); } }} />
                  ))}
                </div>
              ))}
              <p ref={note} className={own.note} aria-hidden="true" />
            </div>
          </div>
        </div>
      </PinnedSection>
    </div>
  );
}
