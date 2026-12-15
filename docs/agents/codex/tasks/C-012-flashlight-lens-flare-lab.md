# C-012 — Laboratorio de la linterna como objeto y del lens flare (`/lab/flashlight`)

## Contexto

Decisión del owner (2026-12-15): mientras se cierra la fase 20, Codex prueba en un laboratorio **la linterna como objeto** (en la mano de David, colocada según hacia dónde mira) y **el lens flare** (de la linterna y de fuentes fuertes, con oclusión). Es lo que el tracking de la fase 20 dejó en «Más adelante». La integración en `/adventure` será una tarea de sonnet después: aquí **no** se toca la aventura.

Lo que ya existe y debes usar, sin modificarlo:
- `createGameRuntime({ playerLight })`: luz que sigue a David; la guía (`docs/authoring/06-ambience.md`) trae el ejemplo de linterna (spot con `angle`, `when`, dirección según `facingToDirection`).
- `packages/engine-renderer-r3f/src/lighting/` (`playerLight.ts`, `usePlayerLight.ts`, `frameLights.ts`, `spriteTint.ts`): cómo se ilumina hoy el fondo y el sprite. Perfiles `bulb`/`flame`/`led`, luces de área, calidad `medium` = 4 luces.
- `/lab/lighting` (casilla «Linterna encendida») y `/lab/scene-tuner` como referencia de laboratorio.
- Problema conocido del pulido: «David queda oscuro con su propia linterna». Aquí se ve si la luz de la mano lo arregla.

## Archivos permitidos

- `apps/web-demo/app/lab/flashlight/**`, `apps/web-demo/lab-content/flashlight/**` (lógica pura y sus tests), `apps/web-demo/public/assets/lab/flashlight/**`.
- `packages/engine-renderer-r3f/src/**`: **solo archivos nuevos** (p. ej. `lighting/lensFlare*.ts(x)`). No modifiques los existentes ni `index.ts`: impórtalos por ruta desde el laboratorio. Si necesitas cambiar uno, para y pregúntalo en `NOTES.md`.
- `e2e/smoke-flashlight.mjs` (nuevo), la línea de su script en el `package.json` raíz, y la ruta nueva en `e2e/bench-fps.mjs`.
- `docs/agents/codex/**`.

## Pasos

1. **Linterna en la mano**: un objeto con su arte (marcador provisional si no hay sprite; propón en el informe el prompt para la cola de imágenes) que va en la mano de David con un desplazamiento por dirección (las de `facingToDirection`) y escalado con `depthScale`. Por delante o por detrás del sprite según la dirección. Encender y apagar.
2. **Cono**: la luz sale de la punta de la linterna, no del centro de David, y apunta hacia donde mira. Que se note sobre el fondo, sobre los planos y sobre el propio David (o razona por qué no debe).
3. **Lens flare**: fantasmas y halo en pantalla cuando una fuente fuerte (la linterna apuntando a cámara, un sol, un farol) está a la vista. Ocluido por los planos de primer plano y por la silueta de David (atenuación gradual, no un corte en seco). Intensidad por calidad: apagado en `low`.
4. **Escena de prueba**: un fondo de la aventura (p. ej. la mina o el backlog) con un plano de primer plano, una fuente fuerte fija y controles: encender, dirección, intensidad, calidad y mostrar la oclusión.
5. Las fórmulas (desplazamiento por dirección, origen y eje del cono, visibilidad u oclusión del flare) van en funciones puras con tests en `lab-content/flashlight/`.
6. **Smoke** propio y **bench** en `low` y `medium`, escritorio y móvil emulado.

## Criterios

- Typecheck, lint, tests de lo tocado, `smoke-flashlight` y el bench, según los niveles de validación. Informe en `reports/C-012.md` con capturas: las cuatro direcciones, delante y detrás de un plano, el flare visible y el flare ocluido.
- Ningún cambio en `/adventure` ni en archivos del renderer que ya existían.
