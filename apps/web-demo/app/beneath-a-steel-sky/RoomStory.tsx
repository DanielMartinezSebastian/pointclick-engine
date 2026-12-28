"use client";
import { useRef, useState } from "react";
import Button from "trama-ui/Button";
import PinnedSection from "trama-ui/PinnedSection";
import ROOMS from "./rooms.json";
import RoomStage, { type RoomId } from "./RoomStage";
import { usePinStep } from "./usePin";
import own from "./landing.module.css";

type Zone = { id: string; name: string };
const list = (items: unknown[], more: number) => `${items.slice(0, 3).map((i) => JSON.stringify(i)).join(", ")}${more > 3 ? ", …" : ""}`;
/** Los datos reales de la sala que se están explicando, tal como los lee el motor. */
const snippet = (id: RoomId, step: number) => {
  const { outline, masks, hotspots } = ROOMS[id];
  return [
    `fondo: "room-${id}.webp"\n// 320 × 192 píxeles, con la paleta de 1994`,
    `capas: fondo → suelo → personajes\n       → primeros planos → zonas`,
    `suelo: [${list(outline, outline.length)}]\n// ${outline.length} puntos`,
    `primerosPlanos: [\n  ${masks.slice(0, 2).map(({ box, baseY }) => `{ box: ${JSON.stringify(box)}, baseY: ${baseY} }`).join(",\n  ")}${masks.length > 2 ? ",\n  …" : ""}\n]`,
    `zonas: [\n  ${hotspots.slice(0, 2).map(({ id: zone, name, box }) => `{ id: "${zone}", name: "${name}", box: ${JSON.stringify(box)} }`).join(",\n  ")},\n  …\n]`,
  ][step]!;
};

const STEPS = [
  { name: "El dibujo", title: "Todo empieza en una imagen", text: "Una sala del juego es un dibujo de 320 × 192 píxeles con la paleta de 1994. Nada más. Por dónde se anda, qué tapa a quién y qué se puede tocar no está en la imagen: lo saqué de los archivos del juego. Por eso Foster, aquí, aún no sabe adónde ir.", hint: "Pulsa en la sala: solo mirará hacia allí." },
  { name: "Las capas", title: "El motor la monta en cinco capas", text: "De atrás hacia delante: el fondo, el suelo, los personajes, los primeros planos y las zonas. Cada una es un dato distinto, y se puede cambiar sin tocar las demás. Así un mismo dibujo sirve para jugar, para andar y para entender.", hint: "Sigue bajando: se vuelven a juntar." },
  { name: "El suelo", title: "Por dónde se anda", text: "El suelo es un polígono. Con él, el motor reparte la sala en una rejilla, busca el camino más corto y lo endereza para que no se vea como un zigzag. Si pulsas fuera del suelo, Foster va al borde más cercano.", hint: "Pulsa en la sala. La línea es el camino que calcula." },
  { name: "Primeros planos", title: "Quién pasa por detrás", text: "Cuatro recortes del propio dibujo se pegan por encima de los personajes. Cada uno lleva una altura: si los pies de Foster quedan por encima de esa línea, el recorte lo tapa; por debajo, lo deja pasar por delante.", hint: "Foster pasea por detrás y por delante. Prueba a quitarlos." },
  { name: "Las zonas", title: "Qué es cada cosa", text: "Cada zona es un rectángulo con un nombre y sus reglas: qué se dice al mirarla y qué pasa al usarla. El nombre sale de los textos del juego. Foster va hasta ella cuando la pulsas y la dice con la letra original.", hint: "Pulsa una zona, o elige una de la lista." },
] as const;

/** La sala de Hyde Park, desmontada pieza a pieza al ritmo del scroll: la sala se separa, se vuelve a juntar y se va activando. */
export default function RoomStory() {
  const wrap = useRef<HTMLDivElement>(null), step = usePinStep(wrap, STEPS.length);
  const [maskOn, setMaskOn] = useState(true), [visit, setVisit] = useState<{ id: string; n: number }>();
  const now = STEPS[step]!, zones = ROOMS["31"].hotspots as Zone[];
  return (
    <div ref={wrap} className={own.pinWrap} style={{ "--steps": STEPS.length } as never}>
      {STEPS.map(({ name }, i) => <i key={name} id={`sala-${i}`} className={own.pinMark} style={{ "--at": i } as never} aria-hidden="true" />)}
      <PinnedSection length={STEPS.length - 1} steps={STEPS.length}>
        <div className={own.story} style={{ "--n": STEPS.length } as never}>
          <div className={own.storyText}>
            <p className={own.chapter}>Capítulo 1 · Una sala <span>{step + 1} / {STEPS.length}</span></p>
            <h3 key={step}>{now.title}</h3>
            <p key={`t${step}`} className={own.swap}>{now.text}</p>
            <pre key={`s${step}`} className={`${own.code} ${own.swap}`} aria-label="Los datos de la sala">{snippet("31", step)}</pre>
            <div className={own.controls} aria-live="polite">
              {step === 3 && <Button label={maskOn ? "Quitar los primeros planos" : "Poner los primeros planos"} emphasis="outline" onClick={() => setMaskOn(!maskOn)} />}
              {step === 4 && zones.slice(0, 7).map((z) => <button key={z.id} type="button" className={own.chip} onClick={() => setVisit({ id: z.id, n: (visit?.n ?? 0) + 1 })}>{z.name}</button>)}
              {step < 3 && <p className={own.hint}>{now.hint}</p>}
            </div>
            <ol className={own.ticks} aria-label="Pasos">
              {STEPS.map(({ name }, i) => <li key={name}><a href={`#sala-${i}`} aria-current={i === step || undefined}>{name}</a></li>)}
            </ol>
          </div>
          <div className={own.storyStage}>
            <RoomStage id="31" step={step} maskOn={maskOn} visit={visit} />
          </div>
        </div>
      </PinnedSection>
    </div>
  );
}

const TABS = Object.entries(ROOMS).map(([id, { name }]) => [id as RoomId, name] as const);
/** Lo mismo, con otras tres salas y en las manos de quien lo lee: se separan en capas y se quitan los primeros planos. */
export function RoomLab() {
  const [id, setId] = useState<RoomId>("28"), [open, setOpen] = useState(false), [maskOn, setMaskOn] = useState(true);
  const room = ROOMS[id];
  return (
    <div className={own.lab}>
      <div className={own.labStage}><RoomStage key={id} id={id} step={4} open={open} maskOn={maskOn} /></div>
      <div className={own.labSide}>
        <div className={own.langButtons} role="group" aria-label="Sala">
          {TABS.map(([room_, name]) => <button key={room_} type="button" aria-pressed={room_ === id} onClick={() => { setId(room_); setOpen(false); }}>{name}</button>)}
        </div>
        <p className={own.note}>{room.outline.length} puntos de suelo · {room.masks.length} primeros planos · {room.hotspots.length} zonas</p>
        <div className={own.controls}>
          <Button label={open ? "Juntar la sala" : "Separar en capas"} emphasis="outline" onClick={() => setOpen(!open)} />
          <Button label={maskOn ? "Quitar primeros planos" : "Poner primeros planos"} emphasis="outline" onClick={() => setMaskOn(!maskOn)} />
        </div>
        <p className={own.hint}>Pulsa en el suelo y Foster anda hasta allí; pulsa una zona y la nombra.</p>
      </div>
    </div>
  );
}
