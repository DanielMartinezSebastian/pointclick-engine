# C-008 — Guía de autoría de la ambientación y limpieza de docs

## Contexto

El motor ha ganado en pocos días luz por capas, perfiles de luz y luces de área, linterna, efectos de cámara y foco, capas recortadas y animadas, escala por escena, planos con huecos y cámara con seguimiento. La documentación está repartida entre ADRs (0011–0015), `docs/authoring/01` y el contrato. Falta una guía que explique cómo usarlo todo junto para dar ambiente a una escena.

## Archivos permitidos

- `docs/authoring/06-ambience.md` (nuevo) y el índice `docs/authoring/README.md`
- `docs/decisions/README.md` (solo el índice)
- `apps/web-demo/app/components/intro/IntroScene.tsx` (el único aviso de lint que queda, `@next/next/no-img-element`)
- `docs/agents/codex/**`

No toques `packages/**` (sonnet trabaja ahí) ni `docs/authoring/01-*` ni el contrato (los mantiene sonnet).

## Pasos

1. `docs/authoring/06-ambience.md` (≤ 200 líneas): receta para ambientar una escena en orden (escala por escena → luces con perfil sobre las fuentes pintadas → capas oscura y emisiva → overlays de estado → planos con huecos y seguimiento → efectos de cámara y foco), con un ejemplo de datos mínimo en cada paso, enlaces a los ADRs y a los laboratorios (`/lab/lighting`, `/lab/planes`, `/lab/magma`, `/lab/mask-editor`, `/lab/scene-tuner` si existe) y los límites conocidos. Toma los datos de los ADRs y de `authoring/01`; si algo no cuadra, dilo en el informe en vez de inventarlo.
2. `docs/decisions/README.md`: añade las entradas que faltan (0011, 0012 y 0013) en orden.
3. Quita el aviso de lint con la solución que recomiende Next 16 para ese caso (consulta su documentación), sin cambiar cómo se ve la intro.

## Criterios

- `npm run lint` con 0 avisos y 0 errores; `npm run typecheck` y `npm run smoke` en verde. Informe en `reports/C-008.md`.
