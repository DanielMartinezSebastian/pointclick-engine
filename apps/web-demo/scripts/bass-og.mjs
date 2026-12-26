// Imagen para compartir /demos/bass (Open Graph, 1200x630): la compone sobre la propia página, con su tema y sus recursos.
// Uso, con el servidor en marcha: node apps/web-demo/scripts/bass-og.mjs [http://localhost:3000]
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const url = `${process.argv[2] ?? "http://localhost:3000"}/demos/bass`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(url);
await page.getByRole("button", { name: "Nueva partida", exact: true }).waitFor();
await page.evaluate(async () => {
  const A = "/assets/demos";
  const root = document.querySelector("h1").closest('[role="dialog"]').parentElement;
  // Un píxel del juego son 5x6: la sala (320x192) cubre 1200 de ancho y se ve su mitad de arriba, corrida a la derecha para dejar sitio al título.
  const px = 1200 / 320, py = px * 1.2, shift = 122;
  const sprite = (src, x, feet, w, h) => `<img src="${src}" style="position:absolute;image-rendering:pixelated;left:${(x + shift) * px}px;top:${(feet - h) * py - 20}px;width:${w * px}px;height:${h * py}px">`;
  const size = async (src) => { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight]; };
  const foster = `${A}/bass-ref/actors/foster/walk_041.png`, joey = `${A}/bass-ref/actors/joey/down_001.png`;
  const [fw, fh] = await size(foster), [jw, jh] = await size(joey);
  // Los fotogramas son de la rejilla del juego o un múltiplo suyo: se llevan a su alto real (56 y 28 filas).
  root.insertAdjacentHTML("beforeend", `<div id="og" style="position:absolute;inset:0;z-index:2000;overflow:hidden;background:#000">
    <img src="${A}/bass-opening/rooms/s0.png" style="position:absolute;left:${shift * px}px;top:-20px;width:1200px;height:${192 * py}px;image-rendering:pixelated">
    ${sprite(foster, 66, 84, 56 * (fw / fh) * 1.2, 56)}${sprite(joey, 122, 84, 28 * (jw / jh) * 1.2, 28)}
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,#0b0b0d 0%,#0b0b0d 38%,#0b0b0d00 60%),linear-gradient(#0b0b0d00 55%,#0b0b0de0 92%)"></div>
    <div style="position:absolute;left:64px;top:92px;color:#ead9be;font:400 148px/.8 var(--menu-display);text-transform:uppercase;text-shadow:0 6px 0 #3b302b,0 10px 24px #000">Beneath a<br>Steel Sky</div>
    <div style="position:absolute;left:68px;top:376px;color:#a4b9ad;font:400 42px/1.1 var(--menu-font);text-shadow:0 2px 6px #000">El clásico de 1994, entero en tu navegador</div>
    <div style="position:absolute;left:64px;bottom:66px;padding:14px 34px 16px;border:18px solid transparent;border-width:8px 18px;border-image:var(--menu-button-on) 17 fill / 18px stretch;color:#ffc45f;font:400 48px/1 var(--menu-display);text-transform:uppercase">▶ Jugar</div>
    <div style="position:absolute;right:62px;bottom:70px;text-align:right;color:#eee3ce;font:400 30px/1.15 var(--menu-font);text-shadow:0 2px 6px #000"><span style="color:#a4b9ad">Juego original</span> · Revolution Software<br><span style="color:#a4b9ad">Motor</span> · Point &amp; Click Game Engine</div>
    <div style="position:absolute;inset:0;border:26px solid transparent;border-image:var(--menu-frame) 50 / 32px stretch"></div>
  </div>`);
  await document.fonts.ready;
  await Promise.all([...document.querySelectorAll("#og img")].map((i) => i.decode()));
});
await page.waitForTimeout(500);
await page.screenshot({ path: fileURLToPath(new URL("../public/assets/demos/bass/og.jpg", import.meta.url)), type: "jpeg", quality: 86 });
await browser.close();
