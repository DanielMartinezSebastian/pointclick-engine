# C-009 — Bocadillos sin depender de un CDN de fuentes

## Contexto

En C-003 descubriste que los bocadillos (`<Text>` de drei en `SpeechBubble.tsx`) descargan en tiempo de ejecución un recurso de `cdn.jsdelivr.net` (unicode-font-resolver). Sin esa red el bocadillo no termina nunca. Es un problema del juego, no solo del sandbox: offline, con redes corporativas o por privacidad, la aventura se queda colgada en el primer `say`.

## Archivos permitidos

- `packages/engine-renderer-r3f/src/SpeechBubble.tsx` (solo este archivo del paquete; sonnet trabaja en otros del renderer)
- `apps/web-demo/public/fonts/**` (nuevo) y su licencia, en `apps/web-demo/public/fonts/LICENSE*`
- Si el viewport necesita recibir la URL de la fuente como opción, **para y pregúntalo en `NOTES.md`** en vez de tocar `GameViewportView` (es de sonnet).
- `e2e/smoke-offline-font.mjs` (nuevo) y su línea en el `package.json` raíz
- `docs/agents/codex/**`

## Pasos

1. Consulta la documentación actual de drei `<Text>` y troika-three-text: cómo pasar una fuente local (`font`) y qué hace con los caracteres que no estén en ella (el resolutor de unicode). El objetivo es que **no haya ninguna petición a dominios externos** para pintar un bocadillo.
2. Elige una fuente libre (OFL) con los glifos que usamos: español e inglés (á, é, í, ó, ú, ñ, ü, ¿, ¡, «, », …). Sírvela desde `public/fonts/` con su licencia, y úsala en `SpeechBubble`.
3. Smoke `smoke-offline-font.mjs`: bloquea con Playwright todas las peticiones a dominios que no sean localhost, entra en `/adventure`, comprueba que el primer bocadillo se escribe y se cierra (`data-speech` vuelve a `off`) y que no hubo peticiones externas.
4. Comprueba a ojo que el aspecto de los bocadillos no empeora (captura antes y después).

## Criterios

- Typecheck, lint, tests del renderer, `smoke-offline-font` y `npm run smoke` en verde. Informe en `reports/C-009.md`.
