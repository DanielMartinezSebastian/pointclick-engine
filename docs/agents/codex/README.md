# Codex (programación) — protocolo de trabajo

Canal por archivos entre **opus** (orquesta, revisa y commitea) y **Codex GPT-6.1-Sol** (programa). La cola de imágenes es otra: `apps/web-demo/assets-src/generated/QUEUE.md`.

## Archivos

| Archivo | Quién escribe | Qué es |
|---|---|---|
| `TASKS.md` | opus (estado: también Codex) | Cola de tareas con su estado |
| `tasks/C-NNN-*.md` | opus | La ficha autocontenida de cada tarea: objetivo, archivos permitidos, pasos, criterios |
| `reports/C-NNN.md` | Codex | El informe de cada tarea |
| `NOTES.md` | ambos | Preguntas y avisos que no caben en un informe (añadir al final, con fecha y autor) |

## Ciclo

1. Codex lee este README, el `CLAUDE.md` de la raíz y `TASKS.md`.
2. Toma **la primera** tarea en `[ ]`, la pasa a `[~]` y lee su ficha entera antes de tocar nada.
3. Trabaja **solo** en los archivos permitidos por la ficha.
4. Valida lo que diga la ficha (gate y smokes) y escribe `reports/C-NNN.md` con la plantilla de abajo.
5. Pasa la tarea a `[x]` (o `[!]` si se atasca, explicando por qué en el informe) y sigue con la siguiente `[ ]`. Si no quedan, para.
6. opus revisa, commitea y marca `[✓]` o `[↻]` (en ese caso abre una tarea nueva con lo que cambia).

| Estado | Significa | Quién |
|---|---|---|
| `[ ]` | Pendiente | opus |
| `[-]` | Bloqueada: no empezar | opus |
| `[~]` | En curso | Codex |
| `[x]` | Hecha, pendiente de revisión | Codex |
| `[!]` | Atascada | Codex |
| `[✓]` | Revisada y commiteada | opus |
| `[↻]` | Rechazada; hay otra que la sustituye | opus |

## Reglas

- **No hagas commit ni push.** No uses `git checkout`, `restore`, `stash`, `reset` ni `clean`. opus commitea tras revisar.
- **No toques** `apps/web-demo/next.config.ts` (cambio local del owner) ni archivos fuera de los permitidos por la ficha. Otra sesión (sonnet) trabaja a la vez en `packages/engine-core/**` y en `packages/engine-renderer-r3f/src/**`: no los toques salvo que la ficha lo permita expresamente.
- Si para terminar necesitas tocar algo no permitido, **para**, escríbelo en `NOTES.md` y marca `[!]`.
- Antes de escribir código con una librería, consulta su documentación actual.
- **Validación por niveles** ([docs/workflow/validation-tiers.md](../../workflow/validation-tiers.md)): en cada tarea, typecheck, lint, tests de lo tocado y **solo** los smokes de lo que has tocado. La batería completa la pasa opus al cerrar fase, salvo que la ficha diga otra cosa.
- Las capturas y salidas de prueba van a `.playwright-mcp/` o a `output/` (ignorados), no a `public/`.
- Respeta el estilo del código de alrededor: comentarios en español, nombres en inglés, sin dependencias nuevas salvo que la ficha las permita.

## Plantilla del informe (`reports/C-NNN.md`)

```markdown
# C-NNN — <título>

**Estado**: hecha | atascada
**Archivos**: lista de archivos creados o modificados

## Qué hace
## Decisiones (y desviaciones de la ficha, con su motivo)
## Validación
Comandos ejecutados y su resultado literal (tests, typecheck, lint, smokes).
## Capturas
Rutas.
## No verificado / pendiente
```
