# C-013 — Afinador del exterior: niebla, noche y luces de fuera (`/lab/exterior`)

## Contexto

[ADR-0016](../../../decisions/0016-layered-views-and-atmosphere.md): las vistas al exterior van por capas (cielo de día y de noche, montañas, horizonte, placas de cada vista) con efectos entre ellas. Sonnet pone en el motor los grupos de planos, la atmósfera (`SceneAtmosphere`: niebla, tinte, exposición, saturación, noche) y las luces por grupo (tarea 20.17). El owner necesita un sitio donde probar y afinar esos efectos sobre las escenas reales, como `/lab/scene-tuner` con las luces.

**Bloqueada hasta que opus commitee la 20.17** (estado `[-]` en la cola).

## Archivos permitidos

- `apps/web-demo/app/lab/exterior/**`, `apps/web-demo/lab-content/exterior/**` (lógica pura y tests).
- `e2e/smoke-exterior.mjs` (nuevo) y su línea en el `package.json` raíz.
- `docs/agents/codex/**`.
- Solo lectura: `adventure-content/**`, `lab-content/scene-tuner/**` (reutiliza su patrón de borrador, exportación e importación), el motor.

## Pasos

1. Elegir escena de la aventura (las que tengan grupo `"exterior"`) y ver su atmósfera tal como está en `scenes.ts`.
2. Controles por grupo: niebla (color, densidad, cerca y lejos), tinte, exposición, saturación, noche (0..1), y las luces del grupo (añadir, mover, perfil), sin tocar las del interior.
3. Mover la cámara de un extremo a otro del seguimiento (deslizador) para ver el parallax con los efectos.
4. Exportar e importar la atmósfera como JSON y como TypeScript para pegarlo en `scenes.ts`, y un borrador local recuperable. No escribe en la partida del juego.
5. Presets de partida: atardecer, noche, niebla matinal, tormenta (oscuro con niebla), para que el owner tenga desde dónde empezar.
6. Smoke propio: cambiar niebla y noche altera los píxeles del exterior y no los del interior; exportar e importar conserva la atmósfera; móvil sin desbordes; sin errores.

## Criterios

- Typecheck, lint, tests de lo tocado y `smoke-exterior` en verde. Informe en `reports/C-013.md` con capturas de los cuatro presets en dos escenas.
- Ningún cambio en `/adventure`, en el motor ni en otros laboratorios.
