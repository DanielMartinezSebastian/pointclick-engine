// Armazón del editor de escenas (21.05): carga, jerarquía, inspector con deshacer, guardado al repo, atajos,
// paneles redimensionables y sin desbordes a 1440×900 y 1920×1080. Restaura el JSON que guarda.
// Uso: node e2e/smoke-editor.mjs [base]   (con `next dev`: la ruta de guardado solo existe en desarrollo)
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const ROOM = new URL("../apps/web-demo/adventure-content/layout/adv-room.json", import.meta.url);
const original = readFileSync(ROOM, "utf8");
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
let passed = 0, failed = 0;
const check = async (name, fn) => {
  try { await fn(); passed++; console.log(`PASS ${name}`); }
  catch (error) { failed++; console.log(`FAIL ${name} — ${error.message.split(String.fromCharCode(10)).filter(Boolean).slice(0, 8).join(" | ")}`); }
};
const overflow = (page) => page.evaluate(() => {
  const root = document.scrollingElement;
  const wide = [...document.querySelectorAll("[data-testid=editor] *")].filter((el) => el.getBoundingClientRect().right > innerWidth + 1);
  return { page: root.scrollWidth > innerWidth || root.scrollHeight > innerHeight, wide: wide.slice(0, 3).map((el) => el.className || el.tagName) };
});
const shot = async (page, name) => {
  const file = path.join(tmpdir(), `editor-${name}.png`);
  await page.screenshot({ path: file });
  return file;
};

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  // Empieza con los paneles y la escena por defecto (solo en la primera carga: la recarga comprueba lo recordado).
  await context.addInitScript(() => {
    try {
      if (sessionStorage.getItem("smoke-editor")) return;
      sessionStorage.setItem("smoke-editor", "1");
      localStorage.removeItem("pointclick.editor.v1.panels");
      localStorage.removeItem("pointclick.editor.v1.scene");
    } catch {}
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${base}/editor`);
  const editor = page.getByTestId("editor");
  const status = page.getByTestId("editor-save-status");

  await check("abre la habitación leída del disco (modo desarrollo)", async () => {
    await expect(editor).toHaveAttribute("data-mode", "dev", { timeout: 60000 });
    await expect(editor).toHaveAttribute("data-scene", "adv-room");
    await expect(page.getByTestId("outliner-light:desk-lamp")).toBeVisible();
    await expect(status).toHaveText("✓");
  });

  await check("1440×900 sin desbordes", async () => {
    const result = await overflow(page);
    assert.deepEqual(result, { page: false, wide: [] });
    console.log(`  captura: ${await shot(page, "1440")}`);
  });

  await check("seleccionar en la jerarquía lo muestra en el inspector con su píxel del fondo", async () => {
    await page.getByTestId("outliner-light:desk-lamp").click();
    await expect(page.getByRole("heading", { name: "desk-lamp" })).toBeVisible();
    await expect(page.getByTestId("inspector-pixel")).toContainText(/Píxel del fondo 4(69.9|70), 410/);
  });

  await check("la vista de juego pinta la escena con el motor (WebGL vivo)", async () => {
    await expect(page.getByTestId("editor-game").locator("canvas")).toHaveCount(1, { timeout: 60000 });
    await page.waitForTimeout(2000);
    assert.equal(await page.getByTestId("editor-game").locator("canvas").evaluate((c) => c.getContext("webgl2")?.isContextLost()), false);
  });

  await check("arrastrar un marcador mueve la luz: un arrastre, un paso de deshacer", async () => {
    const handle = page.getByTestId("marker-light:desk-lamp");
    const box = await handle.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 20, { steps: 6 });
    await page.mouse.up();
    await expect(status).toHaveText("●");
    await expect(page.getByTestId("editor-undo")).toHaveText(/Mover desk-lamp/);
    const x = Number(await page.getByTestId("prop-lighting.lights.0.position.0").inputValue());
    assert.ok(x > -8.75, `x = ${x}`);
    await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
    await expect(page.getByTestId("editor-undo")).toBeDisabled();
  });

  await check("el ojo oculta en las vistas sin tocar el documento; el candado impide arrastrar", async () => {
    await page.getByTestId("eye-light:desk-lamp").click();
    await expect(page.getByTestId("marker-light:desk-lamp")).toHaveCount(0);
    await expect(status).toHaveText("✓");
    await page.getByTestId("eye-light:desk-lamp").click();
    await expect(page.getByTestId("marker-light:desk-lamp")).toHaveCount(1);
    await page.getByTestId("lock-light:desk-lamp").click();
    const box = await page.getByTestId("marker-light:desk-lamp").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 40, { steps: 4 });
    await page.mouse.up();
    await expect(status).toHaveText("✓");
    await page.getByTestId("lock-light:desk-lamp").click();
  });

  await check("M o el botón Marcadores ocultan los marcadores para ver la escena limpia", async () => {
    await page.locator("body").click({ position: { x: 5, y: 890 } });
    await page.keyboard.press("m");
    await expect(page.getByTestId("marker-light:desk-lamp")).toHaveCount(0);
    await expect(page.getByTestId("toggle-markers")).toHaveAttribute("aria-pressed", "false");
    await page.getByTestId("toggle-markers").click();
    await expect(page.getByTestId("marker-light:desk-lamp")).toHaveCount(1);
  });

  await check("el inspector tiene un control por propiedad (intensidad, color, perfil, halo)", async () => {
    const inspector = page.getByTestId("inspector");
    await expect(inspector.getByLabel("intensity", { exact: true })).toBeVisible();
    await expect(inspector.getByLabel("color", { exact: true })).toBeVisible();
    await expect(inspector.getByLabel("profile", { exact: true })).toBeVisible();
    await inspector.getByLabel("intensity", { exact: true }).fill("1.5");
    await inspector.getByLabel("intensity", { exact: true }).blur();
    await expect(status).toHaveText("●");
    await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
  });

  await check("iluminación de la escena: sombras de sprites; luz: dureza, sombras y a qué afecta", async () => {
    await page.getByTestId("outliner-lighting:lighting").click();
    const inspector = page.getByTestId("inspector");
    await expect(inspector.getByLabel("intensity", { exact: true })).toBeVisible();
    await inspector.getByLabel("Añadir propiedad").selectOption("spriteShadows");
    await expect(inspector.getByLabel("contact", { exact: true })).toBeVisible();
    await page.getByTestId("outliner-light:desk-lamp").click();
    await inspector.getByLabel("Añadir propiedad").selectOption("affects");
    await expect(inspector.getByLabel("characters", { exact: true })).toBeChecked();
    await inspector.getByLabel("Añadir propiedad").selectOption("castShadows");
    await inspector.getByLabel("Añadir propiedad").selectOption("hardness");
    await expect(inspector.getByLabel("hardness", { exact: true })).toHaveValue("1.5");
    for (let i = 0; i < 4; i++) await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
  });

  await check("la linterna y la superficie de David se editan desde la jerarquía", async () => {
    await page.getByTestId("toggle-torch").click();
    await expect(page.getByTestId("toggle-torch")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("outliner-player-light:torch").click();
    const inspector = page.getByTestId("inspector");
    await expect(inspector.getByLabel("angle", { exact: true })).toBeVisible();
    await inspector.getByLabel("intensity", { exact: true }).first().fill("2.5");
    await inspector.getByLabel("intensity", { exact: true }).first().blur();
    await expect(status).toHaveText("●");
    await expect(page.getByTestId("editor-undo")).toHaveText(/intensity de torch/);
    await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
    await page.getByTestId("outliner-character-surface:david").click();
    await expect(inspector.getByLabel("normalStrength", { exact: true })).toBeVisible();
    await page.getByTestId("toggle-torch").click();
    await page.getByTestId("outliner-light:desk-lamp").click();
  });

  await check("crear, duplicar, recuadro, mover varios, flechas y borrar; lo que tiene lógica no se borra", async () => {
    await page.getByTestId("outliner-add").click();
    await page.getByTestId("add-light-point").click();
    await expect(page.getByTestId("outliner-light:light-point-2")).toBeVisible();
    await page.keyboard.press("Control+d");
    await expect(page.getByTestId("outliner-light:light-point-3")).toBeVisible();
    // Recuadro alrededor de las dos luces nuevas (en el centro del encuadre).
    const frame = await page.getByTestId("editor-game").boundingBox();
    const a = await page.getByTestId("marker-light:light-point-2").boundingBox();
    await page.keyboard.press("Escape");
    // Un recuadro pequeño sobre el punto donde están las dos (el duplicado queda en el sitio del original).
    await page.mouse.move(a.x + 4, a.y + 4);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width - 4, a.y + a.height - 4, { steps: 5 });
    await page.mouse.up();
    await expect(page.getByTestId("outliner-light:light-point-2")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("outliner-light:light-point-3")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("outliner-light:desk-lamp")).toHaveAttribute("aria-selected", "false");
    // Arrastrar una mueve las dos: un paso.
    const before = await page.getByTestId("marker-light:light-point-3").boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 80, a.y + a.height / 2, { steps: 5 });
    await page.mouse.up();
    const after = await page.getByTestId("marker-light:light-point-3").boundingBox();
    assert.ok(after.x - before.x > 30, `la otra luz se movió ${after.x - before.x}px`);
    await expect(page.getByTestId("editor-undo")).toHaveText(/Mover [2-9] elementos/);
    // Con algo con lógica en la selección (el hotspot de la puerta cae en el recuadro), borrar está bloqueado.
    if (await page.getByTestId("outliner-hotspot:room-door").getAttribute("aria-selected") === "true") {
      await expect(page.getByTestId("outliner-delete")).toBeDisabled();
    }
    await page.getByTestId("outliner-light:light-point-2").click();
    await page.getByTestId("outliner-light:light-point-3").click({ modifiers: ["Shift"] });
    await page.mouse.click(frame.x + 4, frame.y + frame.height + 30);
    await page.keyboard.press("Shift+ArrowRight");
    await expect(page.getByTestId("editor-undo")).toHaveText(/Mover 2 elementos/);
    await page.keyboard.press("Delete");
    await expect(page.getByTestId("outliner-light:light-point-2")).toHaveCount(0);
    await page.getByTestId("outliner-hotspot:computer").click();
    await expect(page.getByTestId("outliner-delete")).toBeDisabled();
    await expect(page.getByTestId("inspector-logic")).toBeVisible();
    for (let i = 0; i < 6; i++) await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
  });

  await check("vértices de la zona transitable: arrastrar, añadir y quitar", async () => {
    await page.getByTestId("outliner-ground:ground").click();
    const vertex = page.getByTestId("vertex-outline-3");
    await expect(vertex).toBeVisible();
    const count = await page.locator('[data-testid^="vertex-outline-"]').count();
    const v = await vertex.boundingBox();
    await page.mouse.move(v.x + v.width / 2, v.y + v.height / 2);
    await page.mouse.down();
    await page.mouse.move(v.x + 30, v.y + 10, { steps: 4 });
    await page.mouse.up();
    await expect(status).toHaveText("●");
    await vertex.dblclick();
    await expect(page.locator('[data-testid^="vertex-outline-"]')).toHaveCount(count + 1);
    await page.getByTestId("vertex-outline-4").click({ button: "right" });
    await expect(page.locator('[data-testid^="vertex-outline-"]')).toHaveCount(count);
    for (let i = 0; i < 3; i++) await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
    console.log(`  captura: ${await shot(page, "tools")}`);
    await page.getByTestId("outliner-light:desk-lamp").click();
  });

  await check("tiradores de tamaño y radio; zoom con rueda, F encuadra e Inicio vuelve; llegadas visibles", async () => {
    await page.getByTestId("outliner-hotspot:computer").click();
    const grip = page.getByTestId("handle-size-x+");
    const g = await grip.boundingBox();
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2 + 40, g.y + g.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByTestId("editor-undo")).toHaveText(/ancho de computer/);
    await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
    await page.getByTestId("outliner-light:desk-lamp").click();
    await expect(page.getByTestId("handle-radius")).toBeVisible();
    expect(await page.locator('[data-testid^="arrival-"]').count()).toBeGreaterThan(0);
    const game = page.getByTestId("editor-game");
    const box = await game.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -400);
    await expect.poll(async () => Number(await game.getAttribute("data-zoom"))).toBeGreaterThan(1.2);
    await page.keyboard.press("Home");
    await expect(game).toHaveAttribute("data-zoom", "1.00");
    await page.keyboard.press("f");
    await expect.poll(async () => Number(await game.getAttribute("data-zoom"))).toBeGreaterThan(1.2);
    await page.keyboard.press("Home");
    await expect(game).toHaveAttribute("data-zoom", "1.00");
  });

  await check("reordenar planos arrastrando; imagen con miniatura y recursos; filas de la escala", async () => {
    const order = () => page.locator('[data-testid^="outliner-plane:"]').evaluateAll((all) => all.map((e) => e.dataset.testid));
    const before = await order();
    await page.getByTestId("outliner-plane:room-window-frame").dragTo(page.getByTestId("outliner-plane:room-window-sky"));
    await expect.poll(order).not.toEqual(before);
    await expect(page.getByTestId("editor-undo")).toHaveText(/Reordenar room-window-frame/);
    await page.keyboard.press("Control+z");
    await expect.poll(order).toEqual(before);
    await page.getByTestId("outliner-plane:room-window-frame").click();
    await expect(page.getByTestId("inspector").locator("img")).toBeVisible();
    expect(await page.locator("#editor-assets option").count()).toBeGreaterThan(20);
    await page.getByTestId("outliner-depth-scale:depth-scale").click();
    await expect(page.getByTestId("handle-depth-far")).toBeVisible();
    await expect(page.getByTestId("handle-depth-near")).toBeVisible();
    await expect(status).toHaveText("✓");
    await page.getByTestId("outliner-light:desk-lamp").click();
  });

  await check("Jugar bloquea la edición y quita los marcadores; Parar los devuelve", async () => {
    await page.getByTestId("mode-play").click();
    await expect(page.getByTestId("editor-markers")).toHaveCount(0);
    await expect(page.getByTestId("outliner-add")).toBeVisible();
    await expect(page.getByTestId("outliner-duplicate")).toBeDisabled();
    await page.waitForTimeout(1500);
    await page.keyboard.press("Control+p");
    await expect(page.getByTestId("editor-markers")).toHaveCount(1);
    await expect(page.getByTestId("editor-game").locator("canvas")).toHaveCount(1, { timeout: 30000 });
    await expect(status).toHaveText("✓");
  });

  await check("estados de historia con nombre; la consola lleva al elemento con aviso", async () => {
    await page.locator("summary", { hasText: "Historia" }).click();
    await page.getByTestId("flag-door.fixed").check();
    await page.getByTestId("preset-name").fill("puerta abierta");
    await page.getByTestId("preset-save").click();
    await page.getByRole("button", { name: "Limpiar" }).click();
    await expect(page.getByTestId("flag-door.fixed")).not.toBeChecked();
    await page.getByTestId("preset-puerta abierta").click();
    await expect(page.getByTestId("flag-door.fixed")).toBeChecked();
    await page.getByRole("button", { name: "Limpiar" }).click();
    await page.locator("summary", { hasText: "Historia" }).click();
    await page.getByTestId("outliner-add").click();
    await page.getByTestId("add-hotspot").click();
    await page.getByTestId("outliner-light:desk-lamp").click();
    const link = page.getByTestId("console-issue").filter({ hasText: "hotspot-2" }).first();
    await expect(link).toBeVisible({ timeout: 15000 });
    await link.click();
    await expect(page.getByRole("heading", { name: "hotspot-2" })).toBeVisible();
    await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
    await page.getByTestId("outliner-light:desk-lamp").click();
  });

  await check("F1 abre la ayuda; Mayús restringe el arrastre a un eje", async () => {
    await page.keyboard.press("F1");
    await expect(page.getByTestId("help")).toBeVisible();
    await page.getByRole("button", { name: "Cerrar" }).click();
    await expect(page.getByTestId("help")).toHaveCount(0);
    const handle = page.getByTestId("marker-light:desk-lamp");
    const box = await handle.boundingBox();
    const y0 = box.y;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.keyboard.down("Shift");
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 12, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.up("Shift");
    const after = await handle.boundingBox();
    assert.ok(Math.abs(after.y - y0) < 1.5 && after.x - box.x > 30, `movió ${after.x - box.x}, ${after.y - y0}`);
    await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
  });

  await check("vista 3D junto a la de juego, con el WebGL vivo", async () => {
    await page.getByTestId("views-split").click();
    await expect(page.getByTestId("editor-3d").locator("canvas")).toHaveCount(1, { timeout: 30000 });
    await page.waitForTimeout(2000);
    const lost = await page.locator("canvas").evaluateAll((all) => all.map((c) => c.getContext("webgl2")?.isContextLost()));
    assert.deepEqual(lost, [false, false]);
    for (const p of ["top", "front", "perspective"]) {
      await page.getByTestId(`camera-${p}`).click();
      await expect(page.getByTestId("editor-3d")).toHaveAttribute("data-preset", p);
    }
    console.log(`  captura: ${await shot(page, "split")}`);
    await page.getByTestId("views-game").click();
  });

  await check("editar la posición ensucia; deshacer y rehacer con botones y atajos", async () => {
    const x = page.getByTestId("prop-lighting.lights.0.position.0");
    await x.fill("-8");
    await x.blur();
    await expect(status).toHaveText("●");
    await page.getByTestId("editor-undo").click();
    await expect(status).toHaveText("✓");
    await page.keyboard.press("Control+y");
    await expect(status).toHaveText("●");
    await expect(x).toHaveValue("-8");
    await page.keyboard.press("Control+z");
    await expect(status).toHaveText("✓");
  });

  await check("Ctrl+S guarda en el repo; deshacer y guardar deja el archivo como estaba", async () => {
    const x = page.getByTestId("prop-lighting.lights.0.position.0");
    await x.fill("-8.5");
    await x.blur();
    await expect(page.getByTestId("editor-save")).toBeEnabled();
    await page.keyboard.press("Control+s");
    // El primer guardado valida todo el contenido en `next dev` y recompila el JSON: puede tardar.
    await expect(status).toHaveText("✓", { timeout: 30000 });
    assert.match(readFileSync(ROOM, "utf8"), /"position": ?\[-8\.5,/);
    await expect(page.getByTestId("editor-save")).toBeDisabled();
    await page.keyboard.press("Control+z");
    await expect(status).toHaveText("●");
    await page.keyboard.press("Control+s");
    await expect(status).toHaveText("✓", { timeout: 30000 });
    assert.equal(readFileSync(ROOM, "utf8"), original);
  });

  await check("atajos de foco entre paneles y ↑/↓ en la jerarquía", async () => {
    await page.keyboard.press("Alt+1");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "editor-outliner");
    await page.getByTestId("outliner-light:desk-lamp").focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("heading", { name: "monitor" })).toBeVisible();
    await page.keyboard.press("Alt+3");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "editor-inspector");
  });

  await check("los paneles se pliegan y su tamaño se recuerda", async () => {
    await page.keyboard.press("Control+Alt+3");
    await expect(page.getByRole("region", { name: "Inspector" })).toHaveCount(0);
    await page.keyboard.press("Control+Alt+3");
    const splitter = page.getByRole("separator", { name: "Ancho de la jerarquía" });
    const box = await splitter.boundingBox();
    await page.mouse.move(box.x + 2, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 82, box.y + 200, { steps: 4 });
    await page.mouse.up();
    const width = Number(await splitter.getAttribute("aria-valuenow"));
    assert.ok(width > 300, `ancho ${width}`);
    await page.reload();
    await expect(editor).toHaveAttribute("data-mode", "dev", { timeout: 60000 });
    assert.equal(Number(await page.getByRole("separator", { name: "Ancho de la jerarquía" }).getAttribute("aria-valuenow")), width);
  });

  await check("cambiar de escena", async () => {
    await page.getByTestId("editor-scene").selectOption("adv-town");
    await expect(editor).toHaveAttribute("data-scene", "adv-town");
    await expect(page.getByTestId("outliner-npc:glitch")).toBeVisible();
  });

  await check("1920×1080 sin desbordes", async () => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    const result = await overflow(page);
    assert.deepEqual(result, { page: false, wide: [] });
    console.log(`  captura: ${await shot(page, "1920")}`);
  });

  await check("sin errores de consola ni de página", async () => assert.deepEqual(errors, [], errors.join(" | ")));
} finally {
  if (readFileSync(ROOM, "utf8") !== original) writeFileSync(ROOM, original);
  await browser.close();
}
console.log(`${passed}/${passed + failed} comprobaciones`);
process.exit(failed ? 1 : 0);
