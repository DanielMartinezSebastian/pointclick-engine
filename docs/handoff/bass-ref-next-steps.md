# Handoff: demo BASS (`/demos/bass-ref`) y capacidades SCUMM del motor

> Documento histórico. Para el cierre de la continuación con la introducción y las pantallas
> 0–2, consultar [bass-opening-completion-2026-12-23.md](../_archive/handoff/bass-opening-completion-2026-12-23.md).
> Las rutas temporales y la política del arte de abajo han sido sustituidas por los README actuales.
> Para continuar la ampliación por fases del juego completo, leer primero
> [bass-full-progress.md](bass-full-progress.md).

Fecha: 2026-12-23. Último commit de este trabajo: `c7d5d25`.

## Contexto mínimo

- Demo local de referencia con assets de *Beneath a Steel Sky* (freeware, scummvm.org). **No se publica.**
  El arte va en `apps/web-demo/public/assets/demos/bass-ref/`, que está en `.gitignore`: nunca lo subas.
- Contenido: `apps/web-demo/demo-content/bass-ref/` (`index.ts` escenas/reglas, `actors.json`, `texts.json`, `layers.json`).
  UI propia: `apps/web-demo/app/demos/bass-ref/` (`BassRef.tsx`, `bassUi.tsx`, `bassText.ts`, `characters.ts`).
- La demo consume `dist`: tras tocar `packages/*`, ejecuta `npm run build:packages`.
- Tests: `npx vitest run --root packages/engine-core` (915), `--root packages/engine-renderer-r3f` (292),
  `cd apps/web-demo && npx vitest run demo-content` (17). `forest-lib.test.mjs` falla pero no es de este trabajo.
- Herramientas de extracción (no están en el repo, son temporales):
  `C:\Users\PC\AppData\Local\Temp\claude\C--COMPARTIDO-pointclick-engine\139f3334-a3a8-4002-b6bb-5dcb927612d2\scratchpad\tools\`
  (`sky-disk.mjs`, `sky-cpt.mjs`, `sky-text.mjs`, `disasm.mjs`, `actors.mjs`, `texts.mjs`, `play.mjs` = Playwright
  con pasos `{at:[x,y] en px del juego 320×192, right?, wait?, shot?}`). Los datos del juego, en `scratchpad\bass-dl\bass-cd-1.2`.
  Si se borra el temporal, cópialas antes a un sitio local fuera de git.
- No toques los cambios sin commitear del owner: city-cinematic, `next.config.ts`, `docs/BACKLOG.md`,
  `PlacedSceneItems.tsx`, `SceneDropTargets.tsx`, `SceneHotspots.tsx`, night-forest y `app/demos/page.tsx`.
- Regla de oro: nada de React/R3F/`window` en `engine-core`. Cada capacidad nueva va en el motor, no en la demo.

## Ya hecho (no rehacer)

Sprites de escena con animaciones (`GameScene.sprites`, `act.animate`), `pixelArt` (rejilla de píxel),
acciones por personaje, reposo por dirección (`stand`), `idleLoop`, bocadillo enchufable (`speechBubble`),
NPC acompañante (`npc.follow`) y `act.npcWalkTo`, hablar por dirección (`speakingByDirection`),
salidas por teclado, arreglo de "se queda trabado al cambiar de sala".

## Siguientes pasos (en orden)

1. **Tests del renderer para lo nuevo** (`packages/engine-renderer-r3f`):
   - `selectNpcAnimation` con `speakingByDirection` (elige el clip de la dirección; sin él, `speaking`).
   - Extraer la lógica de paso de `sprite/useNpcFollow.ts` a una función pura (posición, destino, delta → nueva
     posición, moving, facing, ¿llegó?) y testearla.
2. **Acompañante con pathfinding**: `useNpcFollow` va en línea recta y atraviesa obstáculos. Usa `findPath`
   del core sobre el walkmesh de la escena (como el jugador) para seguir y para `npcWalkTo`.
3. **Reposo al azar (Trevor)**: añadir al motor variantes de reposo con peso/pausa aleatoria
   (p. ej. `CharacterDefinition.idleVariants: { clip, weight }[]` + `idlePause: [min,max] ms`), con el azar
   inyectable para tests. Luego usarlo en `TREVOR` y `BILLY` (`characters.ts`) en vez del bucle fijo.
4. **Hablar con Joey**: verbo hablar sobre el NPC `joey` con sus textos del juego (sacar los ids con `disasm.mjs`
   del script de Joey y regenerar `texts.json` con `texts.mjs`; el test "todos los textos existen" lo valida).
5. **Sonido**: el core ya tiene `act.playSfx`. Falta extraer SFX/música de BASS (formato en el código de ScummVM
   `engines/sky/sound.cpp`, `music/`) a `public/assets/demos/bass-ref/sfx/` (ignorado) y engancharlos:
   globo, láser, caída del ancla, puertas.
6. **Documentación** (`docs/authoring/`, `docs/LIBRARY_API_CONTRACT_V1.md`): `sprites`, `pixelArt`,
   `act.animate`, `follow`, `act.npcWalkTo`, `stand`, `actions`, `speakingByDirection`, `idleLoop`,
   `speechBubble`, `PixelArtCharacters`. Archivos cortos (<200 líneas).
7. **Validación visual**: con `npm run dev` en `apps/web-demo`, ejecutar `play.mjs` y comparar con capturas del
   original (puzle completo: Billy → se va → Joey suelda → coger ancla → Billy vuelve; Travelco: revista →
   billete, globo con clic derecho).

## Convenciones

Commits atómicos por paso (`docs/workflow/commit-convention.md`), en inglés y en minúsculas, por ejemplo
`feat(renderer): ...`. Textos y comentarios en español.
