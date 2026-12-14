# Phase 18 — Tracking

> Marca `[x]` solo con Success Criteria validados. Tras cada tarea: gate técnico y `npm run smoke`.

- [x] [01-design](design.md) — opus — _pendiente de la lectura del owner (tono)_
- [x] 02-art — opus — iconos de los packs CC0 y copia con glitch de David
- [x] [03-content-and-playthrough](tasks/03-content-and-playthrough.md) — sonnet
- [x] [04-adventure-route](tasks/04-adventure-route.md) — sonnet
- [x] [05-validation-gate](tasks/05-validation-gate.md) — opus

## Arte con imagegen ([art-plan.md](art-plan.md), desde 2026-12-14)

- [x] [06-style-pilot](tasks/06-style-pilot.md) — opus — _aprobado por el owner el 2026-12-14: room v2, town v3, ítems v2, NPC v4_
- [x] [07-backgrounds](tasks/07-backgrounds.md) — opus — _QUEUE Q-006..Q-010, Q-016, Q-017_
- [x] [08-characters-items-ui](tasks/08-characters-items-ui.md) — opus — _QUEUE Q-003, Q-005, Q-011..Q-015_
- [x] [09-movement-fixes](tasks/09-movement-fixes.md) — sonnet — _e32d788; tests core 721, renderer 165, demo 66; smoke 69/69, 8/8, 57/57. `approach` sin reproducir; tope sur limitado a la vista_
- [x] [12-scene-overlays](tasks/12-scene-overlays.md) — sonnet — _[ADR-0011](../../decisions/0011-scene-overlays.md); tests core 726, renderer 169; smoke 69/69, 8/8, 57/57_
- [x] [10-art-integration](tasks/10-art-integration.md) — sonnet + opus — _3136183 y siguiente; smoke 69/69, 8/8, 57/57. Para el pulido: glitch más marcado, selector de idioma sobre David en la intro, David oscuro con su linterna_
- [x] [13-scene-depth-scale](tasks/13-scene-depth-scale.md) — sonnet — _core 769, renderer 207; smokes verdes. Valores finales en el commit_
- [ ] 14-input-bugs — sin asignar — _vistos en la 18.13: (a) clic pegado a la pared de la puerta de adv-room (fila ~690) dispara `player-reset` por respawn y David vuelve al spawn, quizá el fallo de `approach` de la 18.09; (b) los clics en la franja inferior (y > ~640 de 720) no mueven a David: parece la capa del HUD_
- [ ] [11-art-gate](tasks/11-art-gate.md) — opus

## Gate final (ejecutado el 2026-10-12)

- [x] Gate técnico verde; `validateContent` de la aventura sin errores ni avisos — tests: core 720, renderer 159, demo 66; typecheck y lint sin errores
- [x] Test headless: recorrido completo, órdenes alternativos e intentos fuera de orden — 19 tests del contenido
- [x] Smoke de navegador de `/adventure` por el camino principal, de la intro a los créditos — 57/57
- [x] `/` y `/adventure` no comparten partida guardada (comprobado por el smoke); `npm run smoke` de la demo sigue en 69/69 y 8/8
- [x] Textos en `es` y `en`, con el mismo conjunto de claves (test)
- [x] Créditos con las atribuciones de arte (captura revisada)

No verificado: el orden alternativo de los puzzles 6 y 7 en el navegador (sí en headless); móvil y táctil; la lectura de tono del owner.
