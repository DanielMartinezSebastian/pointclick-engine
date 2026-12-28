"use client";
import { useEffect, useRef } from "react";
import PinnedSection from "trama-ui/PinnedSection";
import { onPin } from "./usePin";
import { ART, JOEY, FPS, clamp, loop } from "./walker";
import own from "./landing.module.css";

/** Cada punto es una descarga: 59 x 22 = 1.298, y 19 x 2 = 38. */
const COLS = 59, ROWS = 22, AFTER_COLS = 19, TOTAL = COLS * ROWS, BUNDLES = AFTER_COLS * 2;
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Las 1.298 descargas de la primera versión se juntan en 38 al ritmo del scroll, y Joey va delante empujándolas. */
export default function Downloads() {
  const wrap = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), joey = useRef<HTMLDivElement>(null), count = useRef<HTMLElement>(null), secs = useRef<HTMLElement>(null);
  const target = useRef(0);

  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext("2d")!, stage = el.parentElement!;
    const css = getComputedStyle(stage), grey = css.getPropertyValue("--mut").trim() || "#8a8288", amber = css.getPropertyValue("--acc").trim() || "#ffb648";
    let cur = 0, shown = -1, dir = 1, w = 0, h = 0;
    const size = () => { const r = devicePixelRatio || 1; w = el.clientWidth; h = el.clientHeight; el.width = w * r; el.height = h * r; ctx.setTransform(r, 0, 0, r, 0, 0); shown = -1; };
    const watcher = new ResizeObserver(size);
    watcher.observe(el);
    size();
    const stop = onPin(wrap.current!, (p) => { target.current = p; });
    const draw = (p: number) => {
      // Quieto al principio y al final; en medio, las descargas se van juntando de izquierda a derecha.
      const e = clamp((p - 0.2) / 0.6, 0, 1), d = w / (COLS + 1);
      ctx.clearRect(0, 0, w, h);
      let merged = 0;
      for (let i = 0; i < TOTAL; i++) {
        const c = i % COLS, r = Math.floor(i / COLS), b = Math.floor((i * BUNDLES) / TOTAL), q = ease(clamp((e * 1.6 - (c / COLS) * 0.6) / 1, 0, 1));
        const x = mix((c + 0.5) * d, ((b % AFTER_COLS) + 0.5) * d, q), y = mix((r + 0.5) * d, (Math.floor(b / AFTER_COLS) + 0.5) * d, q);
        const keep = i === Math.ceil((b * TOTAL) / BUNDLES);
        merged += q;
        ctx.globalAlpha = keep ? 1 : 1 - clamp((q - 0.7) / 0.3, 0, 1);
        ctx.fillStyle = keep && q > 0.5 ? amber : grey;
        ctx.beginPath(); ctx.arc(x, y, d * 0.34, 0, 6.2832); ctx.fill();
      }
      const gone = merged / TOTAL;
      if (count.current) count.current.textContent = String(Math.round(mix(TOTAL, BUNDLES, gone))).replace(/\B(?=(\d{3})+$)/g, ".");
      if (secs.current) secs.current.textContent = mix(6.3, 2.5, gone).toFixed(1).replace(".", ",");
    };
    const stopLoop = loop(stage, (dt, time) => {
      const was = cur;
      cur += (target.current - cur) * Math.min(1, dt * 8);
      if (Math.abs(target.current - cur) < 0.0005) cur = target.current;
      const moving = Math.abs(cur - was) > 0.00015;
      if (moving) dir = Math.sign(cur - was);
      if (cur !== shown) { shown = cur; draw(cur); }
      // Joey va por delante de la ola y mira hacia donde se hace scroll.
      if (joey.current) {
        const front = clamp((cur - 0.2) / 0.6, 0, 1) * 1.1 - 0.02;
        joey.current.style.left = `${clamp(front, 0, 1) * 90}%`;
        joey.current.style.backgroundPositionX = `${((moving ? (dir > 0 ? 8 : 0) + (Math.floor(time * FPS) % 8) : 16) / 16) * 100}%`;
      }
    });
    return () => { stop(); stopLoop(); watcher.disconnect(); };
  }, []);

  return (
    <div ref={wrap} className={own.pinWrap} style={{ "--steps": 2 } as never}>
      <PinnedSection length={2} steps={2}>
        <div className={own.dl}>
          <div className={own.dlHead}>
            <p className={own.chapter}>Capítulo 3 · Lo que se descarga</p>
            <h3>De 1.298 descargas a {BUNDLES}</h3>
            <p>La primera versión pedía más de mil archivos para enseñar una sala. En un móvil eso son segundos mirando una pantalla negra. Ahora pide {BUNDLES}. Sigue bajando: Joey las va juntando.</p>
          </div>
          <div className={own.dlStage}>
            <canvas ref={canvas} role="img" aria-label="1.298 puntos que se juntan en 38: cada punto es una descarga" />
            <div ref={joey} className={own.dlJoey} style={{ aspectRatio: `${JOEY.w} / ${JOEY.h}`, backgroundImage: `url(${ART}/joey.webp)`, backgroundSize: `${JOEY.count * 100}% 100%` }} />
          </div>
          <p className={own.dlTime}><strong ref={count}>1.298</strong> descargas · <strong ref={secs}>6,3</strong> s hasta ver la misma sala en una primera visita, con una conexión 4G simulada.</p>
        </div>
      </PinnedSection>
    </div>
  );
}
