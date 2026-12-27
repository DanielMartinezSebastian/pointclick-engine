"use client";
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import own from "./landing.module.css";

const ART = "/assets/landing/bass";
/** Tramo de pasarela por el que se anda, en píxeles del juego. */
const LEFT = 24, RIGHT = 182, BACK = 74, FRONT = 86;
const SPEED = 46, FPS = 12.5, GAP = 34;
/** Fotogramas de cada tira: oeste, este y quieto (frente, oeste, este). */
const FOSTER = { w: 64, h: 56, steps: 10, count: 23, still: [20, 21, 22] }, JOEY = { w: 32, h: 28, steps: 8, count: 17, still: [16, 0, 8] };
type Actor = typeof FOSTER;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const place = (el: HTMLElement, actor: Actor, x: number, y: number, frame: number) => {
  el.style.left = `${((x - actor.w / 2) / 320) * 100}%`;
  el.style.top = `${((y - actor.h) / 192) * 100}%`;
  el.style.backgroundPositionX = `${(frame / (actor.count - 1)) * 100}%`;
};
const size = ({ w, h, count }: Actor, file: string) => ({ width: `${(w / 320) * 100}%`, height: `${(h / 192) * 100}%`, backgroundImage: `url(${ART}/${file}.webp)`, backgroundSize: `${count * 100}% 100%` });

/** La primera sala del juego: Foster anda hasta donde se pulsa y Joey lo sigue. */
export default function WalkScene() {
  const stage = useRef<HTMLDivElement>(null), foster = useRef<HTMLDivElement>(null), joey = useRef<HTMLDivElement>(null);
  const goal = useRef({ x: 92, y: 82 });

  useEffect(() => {
    // Entra andando: así se ve que se mueve.
    const me = { x: LEFT, y: 80, facing: 1, moving: false }, pal = { x: LEFT - 20, facing: 1, moving: false };
    let frame = 0, last = performance.now(), time = 0, visible = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { me.x = goal.current.x; me.y = goal.current.y; pal.x = me.x + GAP; }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!visible || !foster.current || !joey.current) return;
      time += dt;
      const dx = goal.current.x - me.x, dy = goal.current.y - me.y, far = Math.hypot(dx, dy * 2), step = SPEED * dt;
      me.moving = far > step;
      if (me.moving) { me.x += (dx / far) * step; me.y += (dy / far) * step; if (Math.abs(dx) > 1) me.facing = Math.sign(dx); } else { me.x = goal.current.x; me.y = goal.current.y; }
      // Joey se para a un lado y echa a rodar cuando se queda atrás.
      const near = me.x + (pal.x > me.x ? GAP : -GAP), want = clamp(near < LEFT ? me.x + GAP : near, LEFT - 8, RIGHT + 6), away = want - pal.x;
      pal.moving = Math.abs(away) > (pal.moving ? 1 : 8);
      if (pal.moving) { pal.facing = Math.sign(away); pal.x += Math.sign(away) * Math.min(Math.abs(away), SPEED * 1.05 * dt); }
      const beat = Math.floor(time * FPS);
      place(foster.current, FOSTER, me.x, me.y, me.moving ? (me.facing > 0 ? 10 : 0) + (beat % 10) : FOSTER.still[Math.abs(goal.current.x - 92) < 1 ? 0 : me.facing > 0 ? 2 : 1]!);
      place(joey.current, JOEY, pal.x, clamp(me.y + 3, BACK, FRONT + 3), pal.moving ? (pal.facing > 0 ? 8 : 0) + (beat % 8) : 16);
    };
    frame = requestAnimationFrame(tick);
    const watcher = new IntersectionObserver(([entry]) => { visible = entry!.isIntersecting; });
    if (stage.current) watcher.observe(stage.current);
    return () => { cancelAnimationFrame(frame); watcher.disconnect(); };
  }, []);

  const go = (x: number, y: number) => { goal.current = { x: clamp(x, LEFT, RIGHT), y: clamp(y, BACK, FRONT) }; };
  const onPointer = (e: PointerEvent) => {
    const box = stage.current!.getBoundingClientRect();
    go(((e.clientX - box.left) / box.width) * 320, ((e.clientY - box.top) / box.height) * 192);
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -28 : e.key === "ArrowRight" ? 28 : 0;
    if (step) { e.preventDefault(); go(goal.current.x + step, goal.current.y); }
  };
  return (
    <div className={own.scene} onPointerDown={onPointer}>
      <div ref={stage} className={own.stage} tabIndex={0} role="group" aria-label="La pasarela del juego. Pulsa en ella, o usa las flechas, y Foster irá hacia allí." onKeyDown={onKey}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" src={`${ART}/walkway.webp`} width={320} height={192} />
        <div ref={joey} className={own.actor} style={{ ...size(JOEY, "joey"), left: "-20%" }} />
        <div ref={foster} className={own.actor} style={{ ...size(FOSTER, "foster"), left: "-20%" }} />
      </div>
    </div>
  );
}
