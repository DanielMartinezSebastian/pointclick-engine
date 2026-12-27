"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Button from "trama-ui/Button";
import room from "./room.json";
import own from "./landing.module.css";

const ART = "/assets/landing/bass";
const LAYERS = [
  { id: "background", name: "Fondo", text: "El dibujo de 1994, píxel a píxel y con su paleta original." },
  { id: "ground", name: "Suelo", text: "Por dónde se puede andar. Con esto, el personaje rodea el estanque solo." },
  { id: "actors", name: "Personajes", text: "Cada uno con sus animaciones y su rutina, aunque no esté en pantalla." },
  { id: "masks", name: "Primeros planos", text: "Lo que tapa a quien pasa por detrás: la verja, las plantas, el trípode." },
  { id: "hotspots", name: "Zonas", text: "Qué es cada cosa, qué se puede hacer con ella y qué pasa cuando lo haces." },
] as const;
type LayerId = (typeof LAYERS)[number]["id"];

const pct = (n: number, of: number) => `${(n / of) * 100}%`;
const boxStyle = ([x0, y0, x1, y1]: number[]): CSSProperties => ({ left: pct(x0!, 320), top: pct(y0!, 192), width: pct(x1! - x0!, 320), height: pct(y1! - y0!, 192) });
/** Foster, quieto de frente, dentro de la sala. */
const FOSTER = { x: 118, y: 90, w: 64, h: 56 };

/** Una sala del juego que se separa en las capas con las que la monta el motor. Son sus datos reales. */
export default function XRay() {
  const [open, setOpen] = useState(false), [lit, setLit] = useState<LayerId | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  // Se separa sola la primera vez que se ve.
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => { if (entry!.isIntersecting) { setOpen(true); watcher.disconnect(); } }, { threshold: 0.6 });
    if (ref.current) watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, []);
  const layer = (id: LayerId) => ({ className: own.layer, "data-lit": lit === id || undefined, "data-dim": (lit !== null && lit !== id) || undefined, style: { "--i": LAYERS.findIndex((l) => l.id === id) } as CSSProperties });
  /* eslint-disable @next/next/no-img-element */
  return (
    <div className={own.xray}>
      <div ref={ref} className={own.xrayView} data-open={open || undefined}>
        <div className={own.xrayRoom}>
          <div {...layer("background")}><img alt="Hyde Park, una de las salas del juego" src={`${ART}/room-31.webp`} width={320} height={192} /></div>
          <div {...layer("ground")}><svg viewBox="0 0 320 192" preserveAspectRatio="none" aria-hidden="true"><polygon points={room.outline.map((p) => p.join()).join(" ")} /></svg></div>
          <div {...layer("actors")}>
            {room.actors.map(({ id, x, y, w, h }) => <img key={id} alt="" src={`${ART}/${id}.webp`} style={boxStyle([x, y, x + w, y + h])} />)}
            <span className={own.actor} style={{ ...boxStyle([FOSTER.x, FOSTER.y, FOSTER.x + FOSTER.w, FOSTER.y + FOSTER.h]), backgroundImage: `url(${ART}/foster.webp)`, backgroundSize: "2300% 100%", backgroundPositionX: `${(20 / 22) * 100}%` }} />
          </div>
          <div {...layer("masks")}>{room.masks.map(({ id, box }) => <img key={id} alt="" src={`${ART}/${id}.webp`} style={boxStyle(box)} />)}</div>
          <div {...layer("hotspots")}>{room.hotspots.map(({ id, name, box }) => <i key={id} style={boxStyle(box)}><b>{name}</b></i>)}</div>
        </div>
      </div>
      <div className={own.xrayList}>
        <ul>
          {LAYERS.map(({ id, name, text }) => (
            <li key={id}>
              <button type="button" aria-pressed={lit === id} onClick={() => { setLit(lit === id ? null : id); setOpen(true); }}>
                <strong>{name}</strong><span>{text}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button label={open ? "Juntar la sala" : "Separar en capas"} emphasis="outline" onClick={() => { setOpen(!open); setLit(null); }} />
      </div>
    </div>
  );
  /* eslint-enable @next/next/no-img-element */
}
