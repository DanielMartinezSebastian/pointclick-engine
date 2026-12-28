// Smoke de /lab/planes (tarea 20.05): oclusión por los pies, parallax y hotspots de un plano.
// Requiere la demo arrancada. Uso: node e2e/smoke-planes.mjs [baseUrl]
// Capturas en .playwright-mcp/planes/ (ignoradas por git).
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3000";
const artifacts = ".playwright-mcp/planes";
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const errors = [];

// Píxeles del fondo (1920×1080), como en planesModel.ts.
const JAMB = { x0: 820, y0: 380, x1: 866, y1: 470 }; // marco y muro a la izquierda del hueco, a la altura del torso
const OPENING = { x0: 905, y0: 380, x1: 960, y1: 470 }; // dentro del hueco, donde está David
// Altura visible con el seguimiento del laboratorio (x 1.6, y 0.8): followViewHeight del core.
const VIEW_HEIGHT = Math.min(19.28 - 1.6, (19.28 * 16 / 9 - 3.2) / (16 / 9));

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`${base}/lab/planes`);
  const stage = page.getByTestId("planes-stage");
  await page.waitForFunction(() => document.querySelector('[data-testid="planes-stage"]')?.dataset.ready === "true", null, { timeout: 60000 });
  const box = await stage.boundingBox();
  const settle = (ms = 2200) => page.waitForTimeout(ms);
  const goTo = async (label) => { await page.getByRole("button", { name: label }).click(); await settle(); };
  const camera = async () => stage.evaluate((el) => [Number(el.dataset.camX), Number(el.dataset.camY)]);

  // Decodifica una captura del escenario en el navegador y devuelve sus píxeles.
  const capture = async (name) => {
    const png = await stage.screenshot({ path: `${artifacts}/${name}.png` });
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width; canvas.height = image.height;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return { width: image.width, height: image.height, data: Array.from(context.getImageData(0, 0, image.width, image.height).data) };
    }, png.toString("base64"));
  };
  // Diferencia media (0-255) entre dos capturas en una región en píxeles del fondo (cámara fija: el fondo llena el escenario).
  const regionDiff = (a, b, r) => {
    const sx = a.width / 1920, sy = a.height / 1080;
    let sum = 0, n = 0;
    for (let y = Math.round(r.y0 * sy); y < Math.round(r.y1 * sy); y++) {
      for (let x = Math.round(r.x0 * sx); x < Math.round(r.x1 * sx); x++) {
        const i = (y * a.width + x) * 4;
        sum += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
        n += 3;
      }
    }
    return sum / n;
  };
  // Centro (px del escenario) de los píxeles de un color saturado, en la ventana de la puerta
  // (fracción del escenario), para no confundirlos con la colcha o los pósters.
  const DOOR_WINDOW = [0.36, 0.05, 0.72, 0.45];
  const centroid = (img, test, window = DOOR_WINDOW) => {
    let sx = 0, sy = 0, n = 0;
    const [x0, y0, x1, y1] = window;
    for (let y = Math.round(y0 * img.height); y < Math.round(y1 * img.height); y++) {
      for (let x = Math.round(x0 * img.width); x < Math.round(x1 * img.width); x++) {
        const i = (y * img.width + x) * 4;
        if (test(img.data[i], img.data[i + 1], img.data[i + 2])) { sx += x; sy += y; n++; }
      }
    }
    return n > 20 ? [sx / n, sy / n] : null;
  };
  // El tone mapping (ACES) desatura los colores puros: umbrales holgados, pero que no cogen
  // ni el póster morado ni la pared verdeazulada.
  const magenta = (r, g, b) => r > 178 && b > 178 && g < 110;
  const cyan = (r, g, b) => g > 200 && b > 200 && g - r > 45;
  const yellow = (r, g, b) => r > 190 && g > 190 && b < 110;
  // El suelo del pasillo junto al umbral (marca amarilla), más abajo que el cartel.
  const FLOOR_WINDOW = [0.4, 0.45, 0.62, 0.7]; // sin David, que queda a los lados

  // 1. Oclusión por los pies, con la cámara fija (el fondo ocupa el escenario). Sin la capa viva
  // (su luz se mueve) hasta la sección 4.
  await page.getByLabel("Capa viva (río de glifos y su luz)").uncheck();
  await page.getByLabel("Seguimiento de cámara").uncheck();
  await goTo("A la derecha");
  const empty = await capture("ref-sin-david");
  await goTo("Detrás del marco");
  const behind = await capture("david-detras");
  assert(Number(await stage.getAttribute("data-z")) < 1, "David debe estar detrás del umbral");
  await goTo("Delante del marco");
  const front = await capture("david-delante");
  const jambBehind = regionDiff(behind, empty, JAMB);
  const jambFront = regionDiff(front, empty, JAMB);
  const holeBehind = regionDiff(behind, empty, OPENING);
  assert(holeBehind > 12, `David debe verse por el hueco: ${holeBehind.toFixed(1)}`);
  assert(jambBehind < 3, `Detrás del umbral el marco y el muro tapan a David: ${jambBehind.toFixed(1)}`);
  assert(jambFront > 12, `Delante del umbral David tapa el marco: ${jambFront.toFixed(1)}`);
  console.log(`PASS oclusión por los pies (marco: detrás ${jambBehind.toFixed(1)}, delante ${jambFront.toFixed(1)}; hueco ${holeBehind.toFixed(1)})`);

  // 2. Parallax con seguimiento: dos posiciones de cámara.
  await page.getByLabel("Seguimiento de cámara").check();
  await goTo("A la izquierda");
  const camLeft = await camera();
  const left = await capture("camara-izquierda");
  await goTo("A la derecha");
  const camRight = await camera();
  const right = await capture("camara-derecha");
  const dCam = camRight[0] - camLeft[0];
  assert(dCam > 2, `La cámara debe seguir a David: ${camLeft} -> ${camRight}`);
  const [signL, signR, markL, markR] = [centroid(left, magenta), centroid(right, magenta), centroid(left, cyan), centroid(right, cyan)];
  assert(signL && signR && markL && markR, "Deben verse el cartel del pasillo y la marca del marco");
  const ppu = box.height / VIEW_HEIGHT;
  const wall = -dCam * ppu; // el fondo (depth 0) se mueve como el mundo
  const hall = signR[0] - signL[0]; // depth -0.6
  const frame = markR[0] - markL[0]; // depth 0.1
  // En pantalla: el de detrás se mueve menos que el fondo, el de delante más.
  assert(Math.abs(hall) < Math.abs(wall) && Math.abs(frame) > Math.abs(wall),
    `Orden del parallax en pantalla: pasillo ${hall.toFixed(1)}, fondo ${wall.toFixed(1)}, marco ${frame.toFixed(1)} px`);
  // Respecto al fondo, el plano trasero se desplaza más que el delantero (con la cámara: +0.6; en contra: -0.1).
  const hallRel = hall - wall, frameRel = frame - wall;
  assert(Math.abs(hallRel) > Math.abs(frameRel) * 3, `Desplazamiento respecto al fondo: pasillo ${hallRel.toFixed(1)}, marco ${frameRel.toFixed(1)} px`);
  assert(Math.abs(hallRel / (dCam * ppu) - 0.6) < 0.15, `El pasillo se desplaza 0.6 de la cámara: ${(hallRel / (dCam * ppu)).toFixed(2)}`);
  console.log(`PASS parallax (px en pantalla: pasillo ${hall.toFixed(1)}, fondo ${wall.toFixed(1)}, marco ${frame.toFixed(1)}; respecto al fondo: pasillo ${hallRel.toFixed(1)}, marco ${frameRel.toFixed(1)})`);

  // 2b. Mapa de profundidad (20.15): sin él, la marca del suelo junto al umbral se desplaza con
  // todo el pasillo (0.6 de la cámara respecto al fondo); con él se queda casi con el fondo, y el
  // cartel del techo, blanco en el mapa, sigue moviéndose 0.6.
  const floorRel = (l, r) => {
    const [a, b] = [centroid(l, yellow, FLOOR_WINDOW), centroid(r, yellow, FLOOR_WINDOW)];
    assert(a && b, "Debe verse la marca amarilla del suelo del pasillo");
    return (b[0] - a[0] - wall) / (dCam * ppu);
  };
  const floorPlain = floorRel(left, right);
  await page.getByLabel("Mapa de profundidad del pasillo").check();
  await goTo("A la izquierda");
  const leftMap = await capture("mapa-izquierda");
  await goTo("A la derecha");
  const rightMap = await capture("mapa-derecha");
  const floorMapped = floorRel(leftMap, rightMap);
  const signMapped = (centroid(rightMap, magenta)[0] - centroid(leftMap, magenta)[0] - wall) / (dCam * ppu);
  assert(Math.abs(floorPlain - 0.6) < 0.15, `Sin mapa, el suelo se desplaza como el pasillo: ${floorPlain.toFixed(2)}`);
  assert(Math.abs(floorMapped) < 0.2, `Con mapa, el suelo del umbral se queda con el fondo: ${floorMapped.toFixed(2)}`);
  assert(Math.abs(signMapped - 0.6) < 0.15, `Con mapa, el fondo del pasillo conserva su parallax: ${signMapped.toFixed(2)}`);
  console.log(`PASS mapa de profundidad (suelo junto al umbral: sin mapa ${floorPlain.toFixed(2)}, con mapa ${floorMapped.toFixed(2)}; cartel ${signMapped.toFixed(2)} de la cámara)`);
  await page.getByLabel("Mapa de profundidad del pasillo").uncheck();
  await goTo("A la derecha"); // el paso 3 empieza con la cámara a la derecha, como en el 2

  // 3. El hotspot del cartel (plano del pasillo) sigue a su imagen.
  const click = async ([x, y]) => page.mouse.click(box.x + x, box.y + y);
  const menuOpen = () => page.getByRole("menuitem").count();
  await click(signR);
  await page.waitForTimeout(700);
  assert(await menuOpen() > 0, "Un clic en el cartel (cámara a la derecha) abre el menú de verbos");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  if (await menuOpen() > 0) await page.mouse.click(box.x + 20, box.y + 20);
  await page.waitForTimeout(300);
  await click(signL); // donde estaba con la cámara a la izquierda: ya no está ahí
  await page.waitForTimeout(700);
  assert.equal(await menuOpen(), 0, "Donde estaba el cartel antes ya no hay hotspot");
  await goTo("A la izquierda");
  const again = await capture("cartel-izquierda");
  await click(centroid(again, magenta));
  await page.waitForTimeout(700);
  assert(await menuOpen() > 0, "Un clic en el cartel (cámara a la izquierda) abre el menú de verbos");
  console.log(`PASS el hotspot del plano sigue a su imagen (cartel ${signL[0].toFixed(0)} -> ${signR[0].toFixed(0)} px)`);
  await page.keyboard.press("Escape");
  if (await menuOpen() > 0) await page.mouse.click(box.x + 20, box.y + 20);

  // 4. Capa viva (20.08): el río del pasillo se mueve, se para con movimiento reducido y su luz
  // aclara a David cuando se acerca.
  await page.getByLabel("Seguimiento de cámara").uncheck();
  await page.getByLabel("Capa viva (río de glifos y su luz)").check();
  await goTo("A la derecha");
  const HOLE = { x0: 875, y0: 330, x1: 1090, y1: 640 }; // el suelo del pasillo, por el hueco
  const t0 = await capture("vivo-t0");
  await page.waitForTimeout(700);
  const t1 = await capture("vivo-t1");
  const moving = regionDiff(t0, t1, HOLE);
  assert(moving > 0.8, `La capa viva debe cambiar entre dos instantes: ${moving.toFixed(2)}`);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(600);
  const r0 = await capture("reducido-t0");
  await page.waitForTimeout(700);
  const r1 = await capture("reducido-t1");
  const still = regionDiff(r0, r1, HOLE);
  assert(still < 0.2, `Con movimiento reducido la capa viva queda quieta: ${still.toFixed(2)}`);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const tintFar = Number(await stage.getAttribute("data-tint"));
  await goTo("Delante del marco");
  await page.waitForTimeout(400);
  const tintNear = Number(await stage.getAttribute("data-tint"));
  await capture("vivo-david-cerca");
  assert(tintNear > tintFar + 0.08, `La luz del río aclara a David al acercarse: lejos ${tintFar}, cerca ${tintNear}`);
  console.log(`PASS capa viva (cambio ${moving.toFixed(2)}, reducido ${still.toFixed(2)}; tinte de David lejos ${tintFar}, cerca ${tintNear})`);

  // 5. Atmósfera del grupo "exterior" (20.17, ADR-0016), con la cámara fija y el mapa de
  // profundidad: la niebla crece con la distancia; la noche y la farola solo tocan el exterior.
  await page.getByLabel("Capa viva (río de glifos y su luz)").uncheck();
  await page.getByLabel("Mapa de profundidad del pasillo").check();
  await goTo("A la izquierda");
  const slider = (name) => page.getByRole("slider", { name });
  const FAR = { x0: 920, y0: 230, x1: 1040, y1: 320 }; // techo y cartel: el fondo del pasillo (blanco en el mapa)
  const NEAR = { x0: 900, y0: 610, x1: 1060, y1: 640 }; // suelo junto al umbral (casi negro en el mapa)
  const INSIDE = { x0: 1180, y0: 300, x1: 1400, y1: 520 }; // la pared de la habitación, a la derecha de la puerta (David está a la izquierda)
  const meanColor = (img, r) => {
    const sx = img.width / 1920, sy = img.height / 1080;
    const sum = [0, 0, 0];
    let n = 0;
    for (let y = Math.round(r.y0 * sy); y < Math.round(r.y1 * sy); y++) {
      for (let x = Math.round(r.x0 * sx); x < Math.round(r.x1 * sx); x++) {
        const i = (y * img.width + x) * 4;
        sum[0] += img.data[i]; sum[1] += img.data[i + 1]; sum[2] += img.data[i + 2]; n++;
      }
    }
    return sum.map((v) => v / n);
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  // Base: atmósfera puesta pero neutra (niebla a densidad 0, sin noche ni farola).
  await page.getByLabel("Niebla en el exterior").check();
  await slider(/Densidad de la niebla/).fill("0");
  await settle(1800);
  const neutral = await capture("atmosfera-base");
  await slider(/Densidad de la niebla/).fill("0.7");
  await settle(1800); // el fundido de la atmósfera dura ~1 s
  const foggy = await capture("atmosfera-niebla");
  const fogColor = [0xc8, 0xd2, 0xe0];
  const closer = (r) => dist(meanColor(foggy, r), fogColor) / dist(meanColor(neutral, r), fogColor);
  const [farFog, nearFog] = [closer(FAR), closer(NEAR)];
  assert(farFog < nearFog - 0.15, `Con niebla, lo lejano se acerca más a su color que lo cercano: lejos ${farFog.toFixed(2)}, cerca ${nearFog.toFixed(2)}`);
  assert(regionDiff(neutral, foggy, INSIDE) < 2, "La niebla del exterior no toca la habitación");
  await slider(/Densidad de la niebla/).fill("0");
  await slider(/Noche en el exterior/).fill("1");
  await settle(1800);
  const night = await capture("atmosfera-noche");
  const [dayHall, nightHall] = [luma(meanColor(neutral, FAR)), luma(meanColor(night, FAR))];
  const insideNight = regionDiff(neutral, night, INSIDE);
  assert(nightHall < dayHall * 0.6, `De noche el exterior baja: ${dayHall.toFixed(0)} -> ${nightHall.toFixed(0)}`);
  assert(insideNight < 2, `De noche la habitación no cambia: ${insideNight.toFixed(2)}`);
  await slider(/Noche en el exterior/).fill("0");
  await page.getByLabel("Farola solo en el exterior").check();
  await settle(1800);
  const lamp = await capture("atmosfera-farola");
  const [hallLit, insideLit] = [luma(meanColor(lamp, FAR)) - luma(meanColor(neutral, FAR)), regionDiff(neutral, lamp, INSIDE)];
  assert(hallLit > 8, `La farola de fuera aclara el pasillo: +${hallLit.toFixed(1)}`);
  assert(insideLit < 2, `La farola de fuera no llega a la habitación: ${insideLit.toFixed(2)}`);
  console.log(`PASS atmósfera (niebla: lejos ${farFog.toFixed(2)}, cerca ${nearFog.toFixed(2)}; noche ${dayHall.toFixed(0)} -> ${nightHall.toFixed(0)}, habitación ${insideNight.toFixed(2)}; farola +${hallLit.toFixed(1)}, habitación ${insideLit.toFixed(2)})`);
  await page.getByLabel("Farola solo en el exterior").uncheck();
  await page.getByLabel("Niebla en el exterior").uncheck();

  // 6. Sombra de un poste con hueco (20.19, ADR-0017). En `low` no hay sombras, y con render por
  // software la calidad automática es `low`: este paso fuerza la media.
  await page.goto(`${base}/lab/planes?lighting=medium`);
  await page.waitForFunction(() => document.querySelector('[data-testid="planes-stage"]')?.dataset.ready === "true", null, { timeout: 60000 });
  await page.getByLabel("Seguimiento de cámara").uncheck();
  await page.getByLabel("Capa viva (río de glifos y su luz)").uncheck();
  await page.getByLabel("Poste con hueco").check();
  await page.getByRole("slider", { name: "Luz del poste" }).fill("1000");
  await goTo("A la izquierda");
  const mark = async (name) => (await stage.getAttribute(name)).split(",").map(Number);
  const [holeMark, solidMark] = [await mark("data-shadow-hole"), await mark("data-shadow-solid")];
  // Luma media de una ventanita de 12x8 px alrededor de un punto del encuadre.
  const lumaAt = (img, [fx, fy]) => {
    let sum = 0, n = 0;
    for (let y = Math.round(fy * img.height) - 4; y < Math.round(fy * img.height) + 4; y++) {
      for (let x = Math.round(fx * img.width) - 6; x < Math.round(fx * img.width) + 6; x++) {
        const i = (y * img.width + x) * 4;
        sum += 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]; n++;
      }
    }
    return sum / n;
  };
  const shadowOn = await capture("sombra-on");
  await page.getByLabel("El poste hace sombra").uncheck();
  await settle(1500);
  const shadowOff = await capture("sombra-off");
  const [solidOn, solidOff, holeOn, holeOff] = [lumaAt(shadowOn, solidMark), lumaAt(shadowOff, solidMark), lumaAt(shadowOn, holeMark), lumaAt(shadowOff, holeMark)];
  assert(solidOn < solidOff * 0.75, `Detrás del poste el suelo queda en sombra: ${solidOff.toFixed(1)} -> ${solidOn.toFixed(1)}`);
  assert(Math.abs(holeOn - holeOff) < 3 && holeOn > solidOn + 5, `La luz pasa por el hueco del poste: ${holeOff.toFixed(1)} -> ${holeOn.toFixed(1)} (sombra ${solidOn.toFixed(1)})`);
  // David tras el poste, con la luz delante: más oscuro con la sombra que sin ella.
  await page.getByRole("slider", { name: "Luz del poste" }).fill("1290");
  await goTo("Tras el poste");
  const tintOff = Number(await stage.getAttribute("data-tint"));
  await page.getByLabel("El poste hace sombra").check();
  await settle(1500);
  const tintOn = Number(await stage.getAttribute("data-tint"));
  await capture("sombra-david");
  assert(tintOn < tintOff - 0.03, `David queda en sombra tras el poste: tinte ${tintOff} -> ${tintOn}`);
  console.log(`PASS sombra del poste (suelo ${solidOff.toFixed(1)} -> ${solidOn.toFixed(1)}; hueco ${holeOff.toFixed(1)} -> ${holeOn.toFixed(1)}; David ${tintOff} -> ${tintOn})`);

  // 7. Sombras sobre las paredes laterales (20.22): un túnel con dos paredes que declaran su máscara
  // y su línea de pie (`shadowWalls`). La sombra del poste cae en vertical sobre la pared derecha; sin
  // paredes receptoras se proyecta como si fuera suelo y no aparece donde toca.
  await page.getByLabel("Poste con hueco").uncheck();
  await page.getByLabel("Túnel con paredes laterales").check();
  await page.getByLabel("El poste hace sombra").check();
  const wallResults = [];
  for (const lightX of [1000, 1100]) {
    await page.getByRole("slider", { name: "Luz del poste" }).fill(String(lightX));
    await page.getByLabel("Las paredes reciben sombra").check();
    await settle(1800);
    const [wallShadow, wallLit] = [await mark("data-wall-shadow"), await mark("data-wall-lit")];
    assert(wallShadow.length === 2 && wallLit.length === 2, "El túnel calcula dónde cae la sombra en la pared derecha");
    const withWalls = await capture(`pared-sombra-${lightX}`);
    await page.getByLabel("Las paredes reciben sombra").uncheck();
    await settle(1800);
    const withoutWalls = await capture(`pared-sin-receptor-${lightX}`);
    const [inShadow, outside, plain] = [lumaAt(withWalls, wallShadow), lumaAt(withWalls, wallLit), lumaAt(withoutWalls, wallShadow)];
    assert(inShadow < outside * 0.8, `Luz ${lightX}: la pared queda más oscura dentro de la sombra: ${inShadow.toFixed(1)} frente a ${outside.toFixed(1)}`);
    assert(plain > inShadow + 15, `Luz ${lightX}: sin paredes receptoras la sombra no cae donde toca: ${plain.toFixed(1)} frente a ${inShadow.toFixed(1)}`);
    wallResults.push(`luz ${lightX}: pared ${outside.toFixed(0)} -> ${inShadow.toFixed(0)} (sin receptor ${plain.toFixed(0)})`);
  }
  console.log(`PASS sombra en paredes laterales (${wallResults.join("; ")})`);

  assert.deepEqual(errors, [], "Sin errores del navegador ni recursos que falten");
  console.log("PASS sin errores de consola, de página ni HTTP");
} finally {
  await browser.close();
}
