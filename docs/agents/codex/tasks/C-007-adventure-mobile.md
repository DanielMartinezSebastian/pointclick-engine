# C-007 — `/adventure` en móvil y táctil

**Fase**: 18 (gate del arte, tarea 11)

## Contexto

Desde hace varias fases queda sin verificar el uso táctil de la aventura: temblor del sprite, opciones de diálogo, arrastre desde la mochila, joystick, tamaño de los objetivos y el selector de idioma, que en la intro cae sobre David.

## Archivos permitidos

- `apps/web-demo/app/adventure/**`
- `e2e/smoke-adventure-mobile.mjs` (nuevo) y su línea `smoke:adventure-mobile` en el `package.json` raíz
- `docs/agents/codex/**`

No toques `packages/**` ni `adventure-content/**`. Si un fallo está en el motor, descríbelo en el informe con su reproducción y no lo arregles.

## Pasos

1. Smoke a 390×844 (y en apaisado 844×390) con `hasTouch` e `isMobile`: intro y selector de idioma, primer paseo con toque, recoger el pico, abrir la mochila y arrastrar el punto y coma al ordenador, abrir un menú de verbos, elegir una opción de diálogo, y la pantalla de créditos.
2. Revisa a ojo las capturas: nada se sale de la pantalla, los objetivos táctiles miden al menos 44 px, los textos se leen.
3. Arregla lo que esté en `app/adventure` (estilos, posiciones, tamaños). En la intro, el selector de idioma no debe caer sobre David.
4. Lista en el informe los problemas que sean del motor, con su reproducción.

## Criterios

- `smoke:adventure-mobile` en verde y el resto de smokes sin cambios. Capturas antes y después. Informe en `reports/C-007.md`.
