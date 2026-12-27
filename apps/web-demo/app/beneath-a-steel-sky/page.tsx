import Button from "trama-ui/Button";
import DeviceMockup from "trama-ui/DeviceMockup";
import FAQSection from "trama-ui/FAQSection";
import Reveal from "trama-ui/Reveal";
import Closing from "./Closing";
import Languages from "./Languages";
import WalkScene from "./WalkScene";
import XRay from "./XRay";
import own from "./landing.module.css";

const PLAY = "/demos/bass", CODE = "https://github.com/DanielMartinezSebastian/pointclick-engine", SITE = "https://www.martinezsebastian.com";
const ROOMS = [[36, "Un club de Hyde Park"], [28, "Belle Vue"], [10, "Sala de control"], [27, "La consulta de Burke"], [76, "El laboratorio"], [69, "Bajo la ciudad"], [90, "Dentro de LINC"]] as const;
const FAQ = [
  "¿Está el juego entero?|Sí, desde la introducción hasta los créditos. Un recorrido automático juega la historia completa y comprueba que se puede terminar.",
  "¿Es legal?|Sí. Revolution Software publicó el juego como gratuito en 2003, y su licencia permite distribuir versiones modificadas si son gratis y se avisa de que lo son. Esta lo es: el juego es suyo; el motor y la adaptación web son míos.",
  "¿Hace falta instalar algo o registrarse?|No. Se abre un enlace y se juega. Las partidas se guardan en tu navegador.",
  "¿Con qué está hecho?|Con un motor propio de código abierto, pointclick-engine, sobre React y Three.js. Sirve para otras aventuras, no solo para esta.",
].join("\n");

export default function Page() {
  return (
    <>
      <header className={own.hero}>
        <WalkScene />
        <div className={own.heroText}>
          <p className={own.kicker}>Beneath a Steel Sky · Revolution Software, 1994</p>
          <h1>Una aventura de 1994, entera en tu navegador</h1>
          <p className={own.lead}>Con sus voces, en siete idiomas y también en el móvil. Sin instalar nada. Pulsa en la pasarela: ya estás jugando.</p>
          <div className={own.actions}>
            <Button label="Jugar gratis" size="lg" href={PLAY} glyph="▶" glyphPosition="start" />
            <a className={own.link} href="#por-dentro">Ver cómo está hecho</a>
          </div>
        </div>
      </header>

      <main>
        <section id="por-dentro" className={own.section}>
          <Reveal className={own.head}>
            <h2>Una sala, por dentro</h2>
            <p>El original es de los tiempos de MS-DOS. Abrí sus archivos, leí sus guiones y convertí cada sala en piezas que un navegador entiende. Esta es una de las 75, con sus datos reales.</p>
          </Reveal>
          <XRay />
        </section>

        <section className={own.section}>
          <Reveal className={own.head}>
            <h2>De 1.298 descargas a 38</h2>
            <p>La primera versión pedía más de mil archivos para enseñar una sala. En un móvil eso son segundos mirando una pantalla negra. Ahora pide 38. Cada punto es una descarga.</p>
          </Reveal>
          <div className={own.dots}>
            <figure><div data-before /><figcaption><strong>6,3 s</strong> Antes, 1.298 descargas</figcaption></figure>
            <figure><div data-after /><figcaption><strong>2,5 s</strong> Ahora, 38 descargas</figcaption></figure>
          </div>
          <p className={own.note}>Tiempo hasta ver la misma sala en una primera visita, medido con una conexión 4G simulada.</p>
        </section>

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
          <Languages />
        </section>

        <section className={own.rooms} aria-label="Otras salas del juego" tabIndex={0}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {ROOMS.map(([id, name]) => <figure key={id}><img alt="" src={`/assets/landing/bass/room-${id}.webp`} width={320} height={192} loading="lazy" /><figcaption>{name}</figcaption></figure>)}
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
