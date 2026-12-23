# Fase 24 — plan de arte (para Codex)

Codex ejecuta [`QUEUE.md`](../../../apps/web-demo/assets-src/generated/QUEUE.md) (pedidos **F-047..F-058**) con los
prompts de [`prompts/forest-night.md`](../../../apps/web-demo/assets-src/generated/prompts/forest-night.md). Reglas
generales en `CODEX.md`. Estos pedidos **usan el bloque nocturno, no el de Adventure**. Siguen en `[-]`
hasta que el owner autorice la preproducción.

## Principio: el arte solo pone dibujo

| Lo pone el **arte** (Codex) | Lo pone el **motor o un script** |
|---|---|
| Forma, color y textura de cada capa, **neutra y bien iluminada** | Noche (versión oscura), luces, sombras, niebla, bruma, haces, brillo de ventanas y luna, desenfoque por capas |
| Ventanas, cristal del farol y luna como **superficies planas** brillantes | Su máscara emisiva (por color) y el resplandor |
| Siluetas y huecos donde se piden | Mapas de profundidad, recortes, tamaño de lienzo, `rect` |

Si el arte trae sombras, glow, rayos o niebla pintados, **se duplican** con los dinámicos y se ven mal en cuanto
la luz se mueve. Por eso el prompt lo prohíbe y la revisión lo rechaza.

## Lo que Codex genera (12 pedidos)

Todos 16:9. El modelo devuelve ~1672×941 y no respeta el tamaño pedido: **no reescalar ni recortar**; el script
de la tarea 02 lo lleva a 2560×1440. Una llamada por variante, sin sobrescribir.

| Q | Salida `raw/…/vN.png` | Fondo | Var. | Qué debe verse | Aceptación |
|---|---|---|---|---|---|
| 047 | `forest-sky` | opaco | 3 | cielo índigo→petróleo, luna plana arriba a la derecha (72 %, 22 %), estrellas, 2–3 bandas de nube | sin horizonte, sin glow en la luna |
| 048 | `forest-castle` | magenta | 3 | castillo en risco (60 % ancho, 22 % × 30 %), torre rota, puente en ruinas, 14–18 ventanas ámbar planas, crestería de montañas, pinos negros; masa oscura opaca hasta abajo | magenta solo en el cielo; ventanas sin halo |
| 049 | `forest-far-trees` | magenta | 2 | dos filas de pinos y árboles muertos, azul petróleo, bajo contraste | ≥ 40 % hueco; corredor 50–68 % |
| 050 | `forest-mid-a` | magenta | 2 | árboles retorcidos inclinados a los bordes, musgo colgante | ~45 % hueco; hueco 30–48 %; corte de bases al 82 % |
| 051 | `forest-mid-b` | magenta | 2 | 4–6 troncos gruesos (≥ 7 % ancho), raíces, tronco caído, helechos | ~55 % hueco; hueco 52–66 %; corte al 88 % |
| 052 | `forest-ground-far` | magenta | 2 | ladera con camino sinuoso que se aleja, rocas, matas | suelo del 45 % al 72 %; borde inferior recto |
| 053 | `forest-ground-mid` | magenta | 2 | camino que se bifurca, setas, raíces, hojas | suelo del 55 % al 86 %; borde inferior recto |
| 054 | `forest-main` | magenta | 3 | camino ancho horizontal (70–92 %), poste de señal sin texto, valla rota, pequeño santuario de piedra | **banda del camino despejada**; suelo hasta el borde inferior |
| 055 | `forest-trunks-near` | magenta | 2 | 2–3 troncos enormes solo en los bordes, raíces | centro 50 % magenta |
| 056 | `forest-foreground` | magenta | 2 | helechos y ramas finas en los bordes | centro 60 % magenta |
| 057 | `forest-foreground-close` | magenta | 2 | 2–3 masas de hojas casi negras, grandes, borrosas | centro 70 % magenta |
| 058 | `forest-props` | magenta | 3 | 6 objetos aislados: farola de hierro, estaca con farol, lápida, piedras con espada, **farol de mano** (ítem), cajón con cuerda | separados, completos, sin suelo ni sombra |

**Orden:** F-047, F-048 y F-054 primero; Claude las revisa y aprueba (fijan paleta y trazo). El resto usa
`raw/forest-castle` y `raw/forest-main` aprobadas como referencia de paleta/trazo (no de composición).

Cada informe de Codex anota, como siempre: archivos, prompt literal, SHA-256, **desviaciones** (tamaño, magenta
no puro, glow/niebla que se haya colado, personas/texto) y no corrige nada por su cuenta.

## Lo que deriva el código (tarea 02, scripts en `assets-src/generated/`)

Sin llamadas de generación. Estilo de `mine-dark.mjs` y `mine-layers.mjs`; reproducible (`node …`) y con `--check`.

1. **`forest-layers.mjs`** — recorta el magenta (`chroma`, con despeckle de 1 px del borde), lleva cada capa a
   **2560×1440** (16:9; margen 320 px por lado y 180 arriba/abajo para el parallax) con el mismo remuestreo que
   `mine-layers.mjs`, y escribe `public/assets/demos/night-forest/<id>.png` y `forest-layers.json` (cajas y `rect`).
   La composición importante queda en el 75 % central; el resto es margen.
2. **`forest-dark.mjs`** — versión oscura de cada capa (`<id>-dark.png`): desatura ~35 %, multiplica por
   `[0.28, 0.34, 0.50]`, contraste ×0.8, tinte frío; conserva el alfa. El cielo y las capas `receivesLight:false`
   no la necesitan.
3. **Máscaras emisivas** (`<id>-emissive.png`, grises): ventanas ámbar del castillo (`r>0.75, g 0.45–0.8, b<0.35`),
   la luna (disco claro del cielo), cristal de farolas/faroles de la hoja de objetos (amarillo pálido plano).
   Umbrales como `emissive()` de `mine-layers.mjs`; revisar a ojo contra la capa.
4. **Mapas de profundidad** (`<id>-depth.png`, grises, mismo lienzo): `ground-far`, `ground-mid` y `main`, con
   la rampa del suelo de `hallway-depth.mjs`: **negro en el borde inferior** (queda pegado al plano de delante) y
   **blanco en el borde superior** (se desplaza `depth` completo), suavizada para que no rasgue. El resto de
   capas se desplazan enteras (sin mapa).
5. **`forest-void.png`** — 1920×1080 liso (verde petróleo casi negro): es el fondo `image` de la escena; todo lo
   demás son planos encima (ver [scene-plan](scene-plan.md)).
6. **Troceado de props** — la hoja de objetos a un PNG por objeto con su caja y su pie (para `baseZ`).

## Revisión (Claude)

- Aceptar solo con magenta plano, **sin glow/niebla/sombras pintados**, píxel y trazo coherentes con David y entre
  capas, y huecos/corredores donde se piden. La alineación fina se arregla con `rect`, no regenerando.
- Probar cada capa sobre fondo claro y oscuro (bordes) y a 2560×1440 antes de pasar a la tarea 03.
- Si falta algo que el motor no puede suplir (p. ej. un corredor cerrado), pedir **edición** de la variante, no de cero.
