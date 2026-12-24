# BASS completo: registro de continuación

**Leer este archivo primero al retomar con Codex o Claude.** Fecha inicial: 2026-12-24.

## Instrucciones del usuario vigentes

- Ampliar la aventura por fases, registrando avances para poder cambiar de agente si se agota la cuota.
- Reutilizar la demo anterior `/demos/bass-ref` y lo resuelto en `/demos/bass-opening`.
  No inventar otra solución si ya existe; añadir al motor solo capacidades que aún falten.
- Comparación visual con el original aplazada. Las pruebas funcionales y de recursos sí están autorizadas.
- Commits atómicos en inglés/minúsculas. No publicar ni hacer push por iniciativa propia.

## Base comprobada

- HEAD al comenzar: `7cf0cf2`; motor previo `a6066dd`, `33ccef4`.
- Introducción y salas 0–2 hasta reactivar a Joey, con guardias, persecución y derrota/reinicio.
- Handoff de esa parte: [bass-opening-guards-2026-12-23.md](bass-opening-guards-2026-12-23.md).
- Últimos tests: core 932, renderer 334, demo 349, Node 7; build y smoke BASS en producción correctos.
- No confundir un recorrido exitoso con contenido o fidelidad gráfica completos.

## Plan y fase activa

Plan: [phase-25-bass-full](../phases/phase-25-bass-full/README.md).
**Fase activa: 1 — continuar después de Joey y completar el taller (pantalla 4).**

- [x] Revisar el estado inicial: árbol limpio.
- [x] Inventariar compacts de las pantallas 3, 4 y 5 con las herramientas existentes.
- [ ] Revisar guiones del despertar, diálogo de Joey, salida 2→4 y objetos del taller.
- [ ] Importar lo necesario con las herramientas existentes, sin duplicar la interfaz.
- [ ] Implementar continuación y un punto de cierre comprobable de esta fase.
- [ ] Tests del recorrido y de recursos; build y prueba funcional del bloque nuevo.
- [ ] Actualizar este registro y dejar los commits antes de pasar al siguiente bloque.

## Dónde está cada cosa

- Contenido actual: `apps/web-demo/demo-content/bass-opening/`.
- UI compartida: `apps/web-demo/app/demos/bass-ref/BassRef.tsx`, `bassUi.tsx`, `characters.ts`.
- Referencia reutilizable de puzles/diálogos/NPCs: `demo-content/bass-ref/index.ts` y sus tests.
- Entrada y finales: `app/demos/bass-opening/BassOpening.tsx`; actualmente `OPENING_END` termina al revivir a Joey.
- Herramientas persistentes **fuera de git**: `C:/COMPARTIDO/bass-ref-local/tools/`.
- Datos: `C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2/`.
- Fuentes de apoyo: `C:/COMPARTIDO/bass-ref-local/sky-src/`.
- Herramientas: `room.mjs`, `opening-actors.mjs`, `opening-texts.mjs`, `icons.mjs`,
  `disasm.mjs`, `roomcpts.mjs`, `sounds.mjs` y lectores `sky-*`.
- El arte extraído está versionado por decisión del propietario; herramientas y datos originales no se suben.

## Comandos y límites conocidos

- Tras tocar paquetes: `npm.cmd run build:packages` (la app consume `dist`).
- `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`.
- `BASS_OPENING_SKIP_INTRO=1` permite probar las salas con `node e2e/smoke-bass-opening.mjs [baseUrl]`.
- El build necesita acceso a las fuentes Google que ya usa el layout. No cambiar el layout por ese motivo.
- Hay cuatro avisos anteriores de lint en generadores; no ampliarlos a este trabajo.
- El smoke general de `/adventure` tenía un timeout en `adv-town`; no afirmar que esté resuelto.
- Assets de comienzo: banco gráfico 0; frame nativo 320×192, exportado a 1600×1152 (5×6).
- Ojo con bancos posteriores: un índice de sprite puede significar otro dibujo en otro banco.
- Los archivos de `output/` son diagnósticos ignorados, nunca la única fuente de un avance.

## Último punto de continuación

Se ha extraído el inventario de las salas 3–5 a `output/bass-next-rooms.txt` (regenerable con
`roomcpts.mjs`). La salida derecha de la sala 2 apunta al taller 4; la sala 3 contiene horno,
ojo de seguridad y ascensores. Confirmar guiones antes de fijar el alcance de cada puzle.
Todavía no hay cambios de contenido de fase 1 en este punto.
