# C-011 — Modo rápido para pruebas (`?test=fast`)

## Contexto

Decisión del owner (2026-12-15): los smokes retrasan mucho el trabajo. Gran parte del tiempo de `smoke-adventure` (unos 7 min) se va esperando a que cada bocadillo se escriba letra a letra y se cierre. Junto con la validación por niveles (`docs/workflow/validation-tiers.md`), se añade un modo rápido **solo para pruebas**, que no cambia qué se comprueba.

## Archivos permitidos

- `apps/web-demo/app/**` (la aventura y la demo leen el parámetro y lo pasan como opciones)
- `packages/engine-renderer-r3f/src/SpeechBubble.tsx` y **solo** el archivo del renderer donde viva la espera entre el fin de la escritura y el cierre del bocadillo (localízalo; si es `GameTouchSpriteRuntime.tsx`, `GameViewportView.tsx` o algo de `scene/`/`lighting/`, **para y pregunta en `NOTES.md`**: sonnet trabaja ahí ahora)
- `e2e/smoke*.mjs` (para que usen el modo rápido) y `docs/workflow/validation-tiers.md` (anotar qué smokes lo admiten)
- `docs/agents/codex/**`

## Pasos

1. `?test=fast` en la URL activa, **solo** si está presente:
   - bocadillos que aparecen ya escritos (o a una velocidad altísima) y se cierran en cuanto termina la escritura, sin la espera de lectura;
   - sin efectos que solo esperan tiempo (p. ej. transiciones de fundido largas), si los hay y el smoke los espera.
   No cambies la lógica del juego, el orden de los guiones ni el estado: solo el ritmo de presentación. Sin el parámetro, el juego queda exactamente igual.
2. Los smokes que recorren diálogos (`smoke-adventure`, `smoke`, `smoke-minimal`, `smoke:adventure-mobile` y los que apliquen) lo usan por defecto, con una variable para desactivarlo (p. ej. `SMOKE_FAST=0`). Las comprobaciones no cambian.
3. Mide el antes y el después de cada smoke afectado (tiempo total) y anótalo en el informe y en `validation-tiers.md`.
4. Una pasada de `smoke-adventure` **sin** el modo rápido al final, para comprobar que no se ha roto el ritmo normal.

## Criterios

- Typecheck, lint, tests del renderer y los smokes afectados en verde, con y sin modo rápido. Informe en `reports/C-011.md` con los tiempos.
