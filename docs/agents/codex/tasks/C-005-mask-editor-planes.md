# C-005 — El editor de máscaras exporta planos de escena

**Fase**: 20, tareas 07 y 09

## Contexto

El motor ya tiene planos con huecos (`ScenePlane`, commit 59fa31a; documentado en `docs/authoring/01-scenes-and-hotspots.md`, sección «Planos con huecos y cámara con seguimiento», y en `/lab/planes`): `image?`, `mask?` (polígono normalizado), `depth`, `baseZ?`, `when?`. Tu editor de C-002 dibuja polígonos: falta que produzca planos completos.

## Archivos permitidos

- `apps/web-demo/app/lab/mask-editor/**`, `apps/web-demo/lab-content/mask-editor/**`, `e2e/smoke-mask-editor.mjs`
- `docs/agents/codex/**`

## Pasos

1. Cada polígono puede marcarse como plano: `depth`, `baseZ` en **fila del fondo** (el editor la convierte a z con la cámara de `adventure-content/layout.ts`, `floorZ`), imagen opcional y nombre.
2. Vista previa: dibujar la línea de `baseZ` sobre el fondo y simular el parallax con un deslizador de cámara (desplazamiento de cada plano = −depth × cámara), sin motor.
3. Exportar `planes: ScenePlane[]` como TypeScript listo para pegar, además del JSON actual. Importar planos desde ese formato.
4. Amplía `smoke:mask-editor` con un plano exportado e importado sin cambios.

## Criterios

- Typecheck, lint, tests y `smoke:mask-editor` en verde. Informe en `reports/C-005.md`.
