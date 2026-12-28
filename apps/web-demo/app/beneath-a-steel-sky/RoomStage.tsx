"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { BassLabel } from "../demos/bass-ref/BassLabel";
import ROOMS from "./rooms.json";
import { ART, FOSTER, Floor, Walker, loop, place, reduced, sheet, toRoom, type Pt } from "./walker";
import own from "./landing.module.css";

export type RoomId = keyof typeof ROOMS;
type Box = readonly number[];
const pct = (n: number, of: number) => `${(n / of) * 100}%`;
/** Una caja de la sala en tantos por ciento. Algunas zonas del juego se salen de la pantalla: aquí se recortan. */
const boxStyle = ([x0, y0, x1, y1]: Box): CSSProperties => {
  const [a, b, c, d] = [Math.max(0, x0!), Math.max(0, y0!), Math.min(320, x1!), Math.min(192, y1!)];
  return { left: pct(a, 320), top: pct(b, 192), width: pct(c - a, 320), height: pct(d - b, 192) };
};
const hits = ([x0, y0, x1, y1]: Box, [x, y]: Pt) => x >= x0! && x <= x1! && y >= y0! && y <= y1!;

/** Los pasos de la sala: del dibujo suelto a la sala jugable. */
export const ROOM_STEPS = ["dibujo", "capas", "suelo", "primeros planos", "zonas"] as const;

/**
 * Una sala del juego montada como la monta el motor, con sus datos reales: fondo, suelo, personajes, primeros planos y zonas.
 * `step` dice qué se enseña y qué se puede hacer: con el dibujo suelto Foster no sabe por dónde ir; con el suelo, anda;
 * con los primeros planos, pasa por detrás; con las zonas, va a lo que se le pulsa. Las capas se separan con `--sep` (0–1).
 */
export default function RoomStage({ id, step, maskOn = true, open, visit }: { id: RoomId; step: number; maskOn?: boolean; /** Capas separadas a mano (si no, las separa el scroll). */ open?: boolean; visit?: { id: string; n: number } }) {
  const room = ROOMS[id], actors = "actors" in room ? room.actors : [];
  const floor = useMemo(() => new Floor(room.outline as unknown as Pt[]), [room]);
  const stage = useRef<HTMLDivElement>(null), foster = useRef<HTMLDivElement>(null), bubble = useRef<HTMLDivElement>(null), masks = useRef<(HTMLImageElement | null)[]>([]);
  const me = useRef(new Walker(0, 0)), look = useRef<number | null>(null), idle = useRef(0), patrol = useRef(0), pending = useRef<string | null>(null), shown = useRef(false);
  const live = useRef({ step, maskOn });
  useEffect(() => { live.current = { step, maskOn }; });
  const [route, setRoute] = useState<Pt[] | null>(null), [hover, setHover] = useState<string | null>(null), [said, setSaid] = useState<string | null>(null);

  // Los puntos del suelo por detrás y por delante de cada primer plano: por ahí se pasea en ese paso.
  const spots = useMemo(() => room.masks.flatMap(({ box, baseY }) => {
    const [x0, y0, x1] = box as Box, cx = (x0! + x1!) / 2, near = (from: number, to: number) => {
      let best: Pt | null = null;
      for (let y = from; y <= to; y += 4) for (let x = x0! + 6; x <= x1! - 6; x += 6) if (floor.has(x, y) && (!best || Math.abs(x - cx) < Math.abs(best[0] - cx))) best = [x, y];
      return best;
    };
    return [near(y0! + 10, baseY - 2), near(baseY + 2, baseY + 30)].filter((p): p is Pt => !!p);
  }), [room, floor]);

  useEffect(() => {
    const f = me.current, [sx, sy] = floor.snap(160, (Math.min(...room.outline.map((p) => p[1]!)) + Math.max(...room.outline.map((p) => p[1]!))) / 2);
    f.x = sx; f.y = sy; f.stop(); idle.current = 0;
    return loop(stage.current!, (dt, time) => {
      if (!foster.current) return;
      const { step: at, maskOn: on } = live.current;
      if (!f.path.length) {
        if (shown.current) { shown.current = false; setRoute(null); }
        if (pending.current) { const name = pending.current; pending.current = null; setSaid(name); setTimeout(() => setSaid((now) => (now === name ? null : now)), 2600); }
        idle.current += dt;
        // Sin nadie que lo mande, Foster pasea por el suelo; en «primeros planos», por detrás y por delante de ellos.
        if (idle.current > 2.4 && (at === 2 || at === 3) && !reduced()) {
          idle.current = 0;
          const to = at === 3 && spots.length ? spots[patrol.current++ % spots.length]! : floor.random();
          f.go(floor.path([f.x, f.y], to));
        }
      }
      f.update(dt);
      const gaze = look.current === null || Math.abs(look.current - f.x) < 14 ? 0 : Math.sign(look.current - f.x);
      place(foster.current, FOSTER, f.x, f.y, f.frame(time, gaze));
      foster.current.style.zIndex = String(Math.round(f.y));
      room.masks.forEach(({ baseY }, i) => { const m = masks.current[i]; if (m) m.style.opacity = at === 1 || (on && f.y < baseY) ? "1" : "0"; });
      if (bubble.current) { bubble.current.style.left = pct(f.x, 320); bubble.current.style.top = pct(f.y - FOSTER.h - 2, 192); }
    });
  }, [room, floor, spots]);

  const walk = (to: Pt, name: string | null = null) => {
    const f = me.current, path = floor.path([f.x, f.y], to);
    f.go(path); idle.current = -3; pending.current = name; shown.current = true; setRoute([[f.x, f.y], ...path]); setSaid(null);
  };
  const zone = (at: Pt) => (room.hotspots as { id: string; name: string; box: Box }[]).find((h) => hits(h.box, at));
  const toZone = (h: { name: string; box: Box }) => walk(floor.snap((h.box[0]! + h.box[2]!) / 2, h.box[3]! + 2), h.name);
  const onPointer = (e: PointerEvent) => {
    const at = toRoom(e, stage.current!.getBoundingClientRect());
    if (step < 2) { look.current = at[0]; idle.current = -2; return; }
    const h = step === 4 ? zone(at) : undefined;
    if (h) toZone(h); else walk(at);
  };
  const onMove = (e: PointerEvent) => {
    const at = toRoom(e, stage.current!.getBoundingClientRect());
    look.current = at[0];
    const h = step === 4 ? zone(at)?.id ?? null : null;
    if (h !== hover) setHover(h);
  };
  const onKey = (e: KeyboardEvent) => {
    const dx = e.key === "ArrowLeft" ? -28 : e.key === "ArrowRight" ? 28 : 0, dy = e.key === "ArrowUp" ? -14 : e.key === "ArrowDown" ? 14 : 0;
    if ((dx || dy) && step >= 2) { e.preventDefault(); walk([me.current.x + dx, me.current.y + dy]); }
  };
  useEffect(() => {
    const h = visit && (room.hotspots as { id: string; name: string; box: Box }[]).find((z) => z.id === visit.id);
    if (h) toZone(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit?.n]);

  const layer = (i: number, name: string) => ({ className: `${own.layer} ${own[name]}`, style: { "--i": i } as CSSProperties });
  /* eslint-disable @next/next/no-img-element */
  return (
    <div className={own.rs} data-step={step} data-free={open !== undefined || undefined} style={open === undefined ? undefined : ({ "--sep": open ? 1 : 0 } as CSSProperties)}>
      <div className={own.rsRoom}>
        <div ref={stage} className={own.rsView} tabIndex={0} role="group" aria-label={`${room.name}. Pulsa en la sala y Foster irá hacia allí.`}
          onPointerDown={onPointer} onPointerMove={onMove} onPointerLeave={() => { look.current = null; setHover(null); }} onKeyDown={onKey}>
          <div {...layer(0, "lyBack")}><img alt={room.name} src={`${ART}/room-${id}.webp`} width={320} height={192} /></div>
          <div {...layer(1, "lyGround")}>
            <svg viewBox="0 0 320 192" preserveAspectRatio="none" aria-hidden="true">
              <polygon points={room.outline.map((p) => p.join()).join(" ")} />
              {route && <polyline points={route.map((p) => p.join()).join(" ")} />}
              {route?.slice(1).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.6} />)}
            </svg>
          </div>
          <div {...layer(2, "lyActors")}>
            {actors.map(({ id: who, x, y, w, h }) => <img key={who} alt="" src={`${ART}/${who}.webp`} style={{ ...boxStyle([x, y, x + w, y + h]), zIndex: Math.round(y + h) }} />)}
            <div ref={foster} className={own.actor} style={{ ...sheet(FOSTER), left: "-20%" }} />
          </div>
          <div {...layer(3, "lyMasks")}>
            {room.masks.map(({ id: mask, box, baseY }, i) => (
              <span key={mask} style={boxStyle(box)} className={own.mask}>
                <img ref={(el) => { masks.current[i] = el; }} alt="" src={`${ART}/${mask}.webp`} />
                <em style={{ top: pct(baseY - box[1]!, box[3]! - box[1]!) }} />
              </span>
            ))}
          </div>
          <div {...layer(4, "lyZones")}>
            {(room.hotspots as { id: string; name: string; box: Box }[]).map(({ id: zoneId, name, box }) => <i key={zoneId} style={boxStyle(box)} data-hover={hover === zoneId || undefined}><b>{name}</b></i>)}
          </div>
          <div ref={bubble} className={own.bubble} data-on={!!said || undefined} aria-live="polite">{said && <BassLabel key={said} text={said} maxWidth={140} scale={null} align="center" color="#ffd58a" />}</div>
        </div>
      </div>
    </div>
  );
  /* eslint-enable @next/next/no-img-element */
}
