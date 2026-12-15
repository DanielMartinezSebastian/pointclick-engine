# C-003 — Smoke de la aventura que espera a los hechos, no al reloj

**Contexto**: `e2e/smoke-adventure.mjs` usa esperas fijas (`waitForTimeout(4500)`, `settleMs`, `holdMs`) después de cada clic de caminar y cada empuje con teclado. Con la máquina cargada, o en tu sandbox, David no ha llegado cuando el smoke ya empuja o hace clic, y falla en puntos distintos cada vez (vuelta del pueblo a la habitación, opciones de HERO_01). Hoy le falló a opus dos de tres pasadas sin ningún cambio de código.

Desde la 18.14 la página expone la posición del jugador sin re-renderizar: el elemento oculto `data-testid="adventure-player"` con `data-player="x,y,z"`, además de `data-testid="adventure-status"` (`data-speech`, `data-scene`).

## Archivos permitidos

- `e2e/smoke-adventure.mjs`
- `docs/agents/codex/**`

## Pasos

1. Helpers que esperan a un hecho con tiempo máximo generoso (p. ej. 20 s) y sondeo corto (150–250 ms):
   - `waitForArrival(timeoutMs)`: la posición del jugador deja de cambiar durante ~600 ms.
   - `waitForScene(id)`, `waitForSpeechOff()` (el `quiet` actual ya se acerca), `waitForMenu()` y `waitForOptions()` con el selector actual.
2. `walkThrough`: clic → `waitForArrival` → si la escena ya cambió, salir → empujar con la tecla **mientras** se sondea la escena, soltando en cuanto cambie o al agotar el tiempo.
3. Sustituye las esperas fijas que esperan a que pase algo por el helper correspondiente. Deja solo las que sean pausas deliberadas, y coméntalo.
4. En cada fallo, añade al detalle la escena y la posición del jugador en ese momento (leyendo `adventure-player`).
5. No cambies **qué** se comprueba (los mismos 58 checks y en el mismo orden), solo **cómo** se espera.

## Criterios

- `smoke-adventure` pasa **3 veces seguidas** en tu entorno (pega las tres salidas en el informe), y lo más rápido que antes o igual.
- `npm run smoke` completo en verde, y el resto de smokes sin cambios.
- Informe en `reports/C-003.md`.
