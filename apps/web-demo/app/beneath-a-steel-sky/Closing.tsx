"use client";
import { useState, type ReactNode } from "react";
import Button from "trama-ui/Button";
import own from "./landing.module.css";

const SITE = "https://www.martinezsebastian.com";
const icon = (body: ReactNode) => <svg viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges" fill="currentColor">{body}</svg>;

/** Lo que trae un cliente, lo que se hace con ello y el servicio que lo explica. Los iconos son nuestros, no del juego. */
const ITEMS = [
  { id: "old", name: "Un programa que se quedó viejo", icon: icon(<><path d="M2 2h12v9H2zM4 4v5h8V4z" fillRule="evenodd" /><path d="M5 12h6v2H5z" /></>), answer: "Lo mismo que has visto aquí: lo abro, entiendo cómo funciona, rescato lo que vale y lo llevo al navegador. Tu equipo lo usa desde cualquier sitio y nadie vuelve a preguntar en qué ordenador estaba instalado.", service: ["Aplicaciones a medida", "desarrollo-de-aplicaciones-a-medida"] },
  { id: "web", name: "Una web que no trae clientes", icon: icon(<><path d="M1 3h14v10H1zM3 7v4h10V7z" fillRule="evenodd" /><path d="M3 4h2v1H3zM6 4h2v1H6z" fill="#12100c" /></>), answer: "La rehago para que se entienda en cinco segundos, cargue al momento y lleve a la gente a escribirte. Con el mismo cuidado por la velocidad y el móvil que en este juego.", service: ["Diseño web a medida", "diseno-web-a-medida"] },
  { id: "sheet", name: "Una hoja de cálculo que ya no puede más", icon: icon(<path d="M2 2h12v12H2zM4 4v2h3V4zM9 4v2h3V4zM4 8v2h3V8zM9 8v2h3V8zM4 12v0h8v0z" fillRule="evenodd" />), answer: "La convierto en una aplicación con tus reglas, tus usuarios y tus datos a salvo. Se acabaron las copias «final_v3_buena».", service: ["Software de gestión a medida", "software-de-gestion-a-medida"] },
  { id: "product", name: "Un producto que hay que ver para entender", icon: icon(<path d="M8 1l6 3v8l-6 3-6-3V4zM4 6v5l3 2V7zM12 6L9 7v6l3-2zM8 3L5 4l3 1 3-1z" fillRule="evenodd" />), answer: "Hago que se pueda tocar, girar, abrir y probar desde el móvil. Quien lo usa lo entiende antes y lo recuerda después.", service: ["Experiencias interactivas y 3D", "experiencias-interactivas-3d"] },
  { id: "task", name: "Una tarea que se repite cada día", icon: icon(<path d="M3 2h8v2h2v5h-2V6H5v2h1v1H5v1H4V9H3V8H2V7h1zM13 14H5v-2H3V8h2v2h6V8h-1V7h1V6h1v1h1v1h1v1h-1z" />), answer: "La dejo funcionando sola y te aviso solo cuando haga falta una persona. Tú vuelves a lo que nadie puede hacer por ti.", service: ["Automatización con IA", "automatizacion-con-ia"] },
  { id: "idea", name: "Una idea por demostrar", icon: icon(<path d="M5 1h6v1h2v6h-2v2H5V8H3V2h2zM6 11h4v1H6zM6 13h4v2H6z" />), answer: "Construyo lo justo para enseñarla funcionando, no en una presentación. Con algo que se puede usar, la conversación es otra.", service: ["Primeras versiones para startups", "desarrollo-mvp-startups"] },
] as const;

/** El cierre se juega como el inventario de una aventura: se elige lo que se tiene y se ve en qué se convierte. */
export default function Closing() {
  const [at, setAt] = useState(0), item = ITEMS[at]!;
  return (
    <div className={own.closing}>
      <div className={own.inventory} role="radiogroup" aria-label="Qué tienes entre manos">
        {ITEMS.map(({ id, name, icon: drawing }, i) => (
          <button key={id} type="button" role="radio" aria-checked={i === at} onClick={() => setAt(i)}>{drawing}<span>{name}</span></button>
        ))}
      </div>
      <div className={own.answer} aria-live="polite">
        <h3>{item.name}</h3>
        <p key={item.id}>{item.answer}</p>
        <div className={own.actions}>
          <Button label="Cuéntame tu caso" size="lg" href={`${SITE}/contacto`} glyph="→" />
          <a className={own.link} href={`${SITE}/servicios/${item.service[1]}`}>{item.service[0]}</a>
        </div>
      </div>
    </div>
  );
}
