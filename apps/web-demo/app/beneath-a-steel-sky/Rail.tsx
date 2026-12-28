"use client";
import { useEffect, useRef } from "react";
import { FOSTER, JOEY, ART, Walker, clamp, follow, loop, reduced } from "./walker";
import own from "./landing.module.css";

const SCALE = 2;
const sprite = (actor: typeof FOSTER | typeof JOEY) => ({ width: actor.w * SCALE, height: actor.h * SCALE, backgroundImage: `url(${ART}/${actor.id}.webp)`, backgroundSize: `${actor.count * 100}% 100%` });

/** Una cornisa por la que andan Foster y Joey hasta `at` (0–1 del ancho): la página los manda con lo que elige o con lo que se desplaza quien la lee. */
export default function Rail({ at }: { at: number }) {
  const box = useRef<HTMLDivElement>(null), foster = useRef<HTMLDivElement>(null), joey = useRef<HTMLDivElement>(null);
  const goal = useRef(at), me = useRef(new Walker(0, 0, FOSTER, 46 * SCALE * 1.4)), pal = useRef(new Walker(-60, 0, JOEY, 48 * SCALE * 1.4)), width = useRef(0);

  useEffect(() => { goal.current = at; }, [at]);
  useEffect(() => {
    const f = me.current, j = pal.current, watcher = new ResizeObserver(([e]) => { width.current = e!.contentRect.width; });
    watcher.observe(box.current!);
    width.current = box.current!.clientWidth;
    f.x = width.current * goal.current;
    const stop = loop(box.current!, (dt, time) => {
      if (!foster.current || !joey.current) return;
      const to = clamp(goal.current * width.current, 70, width.current - 70);
      if (Math.abs(to - f.x) > 3) f.go([[to, 0]]); else f.stop();
      f.update(dt);
      follow(j, f, 70 * SCALE / 2, [-40, width.current + 40]); j.update(dt);
      const gaze = (who: Walker) => (reduced() ? 0 : who === f ? 0 : Math.sign(f.x - who.x));
      foster.current.style.transform = `translateX(${f.x - FOSTER.w * SCALE / 2}px)`;
      foster.current.style.backgroundPositionX = `${(f.frame(time, gaze(f)) / (FOSTER.count - 1)) * 100}%`;
      joey.current.style.transform = `translateX(${j.x - JOEY.w * SCALE / 2}px)`;
      joey.current.style.backgroundPositionX = `${(j.frame(time, gaze(j)) / (JOEY.count - 1)) * 100}%`;
    });
    return () => { stop(); watcher.disconnect(); };
  }, []);

  return (
    <div ref={box} className={own.rail} aria-hidden="true">
      <div ref={joey} className={own.railActor} style={sprite(JOEY)} />
      <div ref={foster} className={own.railActor} style={sprite(FOSTER)} />
    </div>
  );
}
