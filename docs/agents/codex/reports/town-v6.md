# Plaza v6 — casa al noreste, WIP al oeste y parallax

**Estado**: integración hecha.
**Origen**: petición directa del usuario de preparar la plaza v6 para el render real,
reutilizando los cielos y el trabajo de exterior/iluminación reciente.

## Resultado

- `/adventure` usa la plaza v6 con casa arriba a la derecha y WIP a la izquierda.
- Cámara cercana (aprox. 1.96× en 16:9), seguimiento horizontal y vertical suave.
  La plaza se recorre; no se encoge para mostrar todos los destinos a la vez.
- Cielo, montañas y horizonte a tres profundidades, detrás de la silueta original.
  Se reutilizan las fuentes aprobadas de Q-030..Q-040 / ADR-0016.
- Montañas/horizonte con tramos reflejados a su escala original, márgenes laterales
  y prolongación inferior para evitar huecos al moverse las capas.
- Base oscura, máscara emisiva limitada a ventanas/faroles/teclado y luces recalibradas.
  Las puertas abiertas tienen oscuridad y emisión propias: de noche no reaparece la puerta cerrada.
- Cielo nocturno compartido; los flags `exterior.night` y `exterior.fog` mantienen
  la atmósfera de las capas lejanas. No cambian por sí solos la hora de toda la plaza.
- Suelo transitable, colisión de caja, escala de David/NPCs, taza, hotspot de mina,
  llegadas y salidas recolocados. Se conservan IDs, puzzles, condiciones y diálogos.
- La puerta de la sala de máquinas muestra un recorte de la plaza nueva.

## Assets y reproducción

Fuentes: `assets-src/generated/raw/bg-town/v6.png` y
`assets-src/generated/raw/town-v6-layers/{plate,dark,states,clean}.png`.
Las cuatro ediciones usan `image_gen` integrado. Prompts exactos y desviaciones
en `raw/town-v6-layers/README.md`.

Preparación desde la raíz:

```text
node apps/web-demo/assets-src/generated/town-v6.mjs
```

Publicación: `apps/web-demo/public/assets/adventure/background/town-v6/`.
Incluye base, oscuridad, emisión, franja con alfa y variantes, puertas abiertas,
suelo limpio, caja recortada, vista desde el motor, cielos y panoramas con margen.
`manifest.json` conserva dimensiones y cajas de recorte.

De la placa generativa solo se toma el alfa; los colores de arquitectura/suelo
siguen siendo los del original. Se protege el magenta intencionado del damero.
De estados y suelo limpio solo se usan las regiones necesarias, con borde suave.
El alfa de la caja se obtiene de su contorno; se ordena por la fila de sus pies.
Los jardines/rocas cercanos conservan la oclusión por `baseZ`.

## Archivos

- `adventure-content/town-v6.ts`: geometría, cámara, luces y planos medidos en píxeles nativos.
- `adventure-content/scenes.ts`: integración y accesos; pruebas de contenido/estados/suelo adaptadas.
- `assets-src/generated/town-v6.mjs` y assets descritos arriba.
- `e2e/town-v6-layout.mjs`, `e2e/smoke-town-v6.mjs`, adaptación de `smoke-adventure.mjs`.
- `npm run smoke:town` ejecuta la comprobación específica de la plaza.

## Validación

- Typecheck completo: exit 0.
- Lint completo: exit 0, sin avisos.
- Tests de contenido y navegación: 30/30, cinco archivos, exit 0.
- `node e2e/smoke-town-v6.mjs`: exit 0. Alfa/damero y píxeles originales;
  seis vistas (centro, mina cerrada/abierta, casa, noche, niebla); accesos reales
  a mina, motor y habitación; móvil táctil horizontal sin desbordes;
  cero errores de página/consola/recursos. Diferencia RGB en cielo: noche 136.06,
  niebla 40.43. Las partidas de la otra demo permanecen intactas.
- `node e2e/smoke-town-v6.mjs --occlusion`: exit 0. La caja tapa las piernas
  (diferencia RGB 1.10) y deja visible la cabeza (47.39); capturas de delante/detrás
  y del tejado. Recorrido hasta los puntos con clics reales y sin teletransporte.
- El recorrido completo llegó a recoger la taza, dar la pista del glitch y volver
  a la casa; detectó que la suelta del pósit quedaba detrás de otras mallas.
  La diana de la mina se ha adelantado manteniendo exactamente su proyección sobre la puerta.
  También se ha retirado el acercamiento adicional, que no era necesario.
- `node e2e/smoke-town-v6.mjs --mine-interaction`: exit 0 tras la corrección.
  Menú real y arrastre del pósit abren la mina (`backlog.open=true`), sin consumir
  el objeto y sin errores. Captura en `mine-interaction-result.png`.
  No se ha repetido hasta los créditos el recorrido completo tras esta corrección.
- Capturas y logs: `.playwright-mcp/town-v6/`.

## Límites

La plaza conserva su resolución nativa **1672×941**, sin ampliación artificial.
El seguimiento acerca la vista; no añade detalle real al original. Los panoramas
son más anchos mediante repetición, no por aumentar el tamaño del píxel.
Las ediciones generativas no garantizan registro exacto al píxel; se limitan a
sus recortes y máscaras. La caja conserva su dibujo opaco original en lugar de
la pieza de cristal de la plaza anterior.

No se han modificado el core, renderer ni `next.config.ts` para esta petición.
Había otros cambios de iluminación/sombras/linterna en el árbol, conservados.
Sin commit ni push.
