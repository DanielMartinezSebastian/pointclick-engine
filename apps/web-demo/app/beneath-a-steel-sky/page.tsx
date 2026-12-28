import DeviceMockup from "trama-ui/DeviceMockup";
import FAQSection from "trama-ui/FAQSection";
import Reveal from "trama-ui/Reveal";
import ScrollProgress from "trama-ui/ScrollProgress";
import SmoothScroll from "trama-ui/SmoothScroll";
import Closing from "./Closing";
import Downloads from "./Downloads";
import Hero from "./Hero";
import Rooms from "./Rooms";
import RoomStory, { RoomLab } from "./RoomStory";
import SpriteStory from "./SpriteStory";
import Voices from "./Voices";
import own from "./landing.module.css";

const PLAY = "/demos/bass", CODE = "https://github.com/DanielMartinezSebastian/pointclick-engine", SITE = "https://www.martinezsebastian.com";
const FAQ = [
  "¿Está el juego entero?|Sí, desde la introducción hasta los créditos. Un recorrido automático juega la historia completa y comprueba que se puede terminar.",
  "¿Es legal?|Sí. Revolution Software publicó el juego como gratuito en 2003, y su licencia permite distribuir versiones modificadas si son gratis y se avisa de que lo son. Esta lo es: el juego es suyo; el motor y la adaptación web son míos.",
  "¿Hace falta instalar algo o registrarse?|No. Se abre un enlace y se juega. Las partidas se guardan en tu navegador.",
  "¿Con qué está hecho?|Con un motor propio de código abierto, pointclick-engine, sobre React y Three.js. Sirve para otras aventuras, no solo para esta.",
].join("\n");

export default function Page() {
  return (
    <>
      {/* Scroll con inercia, como en las demos de Trama: las secciones fijadas llevan el relato al ritmo de la rueda. */}
      <SmoothScroll feel="cinematic" syncGsap={false} />
      <ScrollProgress placement="top" size="sm" label="Cuánto llevas de la página" />
      <Hero play={PLAY} code={CODE} />

      <main>
        <section id="por-dentro" className={`${own.section} ${own.intro}`}>
          <Reveal className={own.head}>
            <h2>Cómo está hecho, pieza a pieza</h2>
            <p>El original es de los tiempos de MS-DOS. Abrí sus archivos, leí sus guiones y convertí cada sala en piezas que un navegador entiende. Baja despacio: aquí se desmontan una sala, un personaje y una descarga, y todo se puede tocar.</p>
          </Reveal>
        </section>
        <RoomStory />
        <section className={own.section}>
          <Reveal className={own.head}>
            <h2>Ahora, otras tres salas</h2>
            <p>Son sus datos reales, sin retocar. Sepáralas en capas, quita los primeros planos y manda a Foster a donde quieras.</p>
          </Reveal>
          <RoomLab />
        </section>
        <SpriteStory />
        <Downloads />

        <section className={own.section}>
          <div className={own.phone}>
            <div className={own.phoneFrame}><DeviceMockup device="phone" platform="android" image="/assets/landing/bass/phone.webp" alt="El juego en un móvil en vertical, con sus botones y su mando" imageScroll="none" motion="pointer" finish="graphite" /></div>
            <Reveal className={own.head}>
              <h2>Pensado para el pulgar</h2>
              <p>Se diseñó para un ratón de dos botones. En el móvil se toca para mirar, se mantiene pulsado para usar y se acerca la vista con dos dedos. La cámara sigue a quien habla y los botones quedan donde llega el pulgar.</p>
              <p>También se puede jugar con el teclado, a pantalla completa y con seis partidas guardadas.</p>
            </Reveal>
          </div>
        </section>

        <section className={own.section}>
          <Reveal className={own.head}>
            <h2>Siete idiomas y 3.466 voces</h2>
            <p>El disco de 1994 guardaba siete traducciones y las voces en inglés. Aquí el idioma se cambia a mitad de partida, y cada texto dura lo que dura su voz.</p>
          </Reveal>
          <Voices />
        </section>

        <section className={own.section} aria-label="Otras salas del juego">
          <Reveal className={own.head}>
            <h2>Setenta y cinco salas, todas así</h2>
            <p>Recorre la galería: la sala que señales se abre y Foster y Joey van hasta ella. Cada una está montada con las mismas cinco capas.</p>
          </Reveal>
          <Rooms />
        </section>

        <section className={own.section}>
          <FAQSection kicker="" title="Lo que suelen preguntar" items={FAQ} layout="split" align="left" presentation="lines" variant="minimal" multiple={false} defaultOpen={-1} />
        </section>

        <section id="contacto" className={`${own.section} ${own.end}`}>
          <Reveal className={own.head}>
            <h2>¿Y tú, qué tienes en el inventario?</h2>
            <p>Soy Daniel Martínez Sebastián y me dedico a esto: webs y aplicaciones a medida que la gente quiere usar. Elige lo que tienes entre manos y te digo qué haría con ello.</p>
          </Reveal>
          <Closing />
        </section>
      </main>

      <footer className={own.footer}>
        <p>Juego original © Revolution Software Ltd. Versión web modificada y gratuita, sin relación con sus autores. <a href="/assets/demos/bass/readme.txt">Licencia del juego</a></p>
        <nav aria-label="Enlaces"><a href={PLAY}>Jugar</a><a href={CODE}>Código del motor</a><a href={SITE}>martinezsebastian.com</a></nav>
      </footer>
    </>
  );
}
