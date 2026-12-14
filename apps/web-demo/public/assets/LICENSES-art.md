# Licencias del arte

Arte que se sirve con la demo. Las fuentes de terceros sin modificar están en `apps/web-demo/assets-src/` (ver su `README.md`). El audio tiene su propio `audio/LICENSES.md`.

## Arte generado (`/adventure`)

| Archivos | Cómo se hizo |
|---|---|
| `adventure/background/*` | Generados con OpenAI `image_gen` (skill `imagegen` de Codex) a partir de `apps/web-demo/assets-src/generated/prompts/` y la biblia de estilo `style.md`; postproceso con `postprocess.mjs` (recorte a 1920×1080; la capa `bg-room-door.png` es un recorte difuminado de una edición del fondo) |
| `adventure/items/*.png` | Una hoja de 10 objetos generada igual (`prompts/items-sheet.md`), cortada y reducida a 64×64 |
| `adventure/sprites/imported/*.png` | HERO_01: idle generado (`prompts/npc-imported.md`) y frames de habla por edición de ese idle (`prompts/npc-imported-speaking.md`) |

El registro de cada encargo, las variantes descartadas y el motivo de cada elección están en `apps/web-demo/assets-src/generated/QUEUE.md`. Las salidas en bruto no se versionan.

## Arte de terceros (demo técnica `/`)

`/adventure` ya no usa nada de esta tabla.

| Archivos | Obra | Autor | Licencia | Origen | Cambios |
|---|---|---|---|---|---|
| `background/sciFiLab.jpg` | Sci Fi Level | Jeremy Gooch (jeremygooch.blogspot.com) | [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/) | https://opengameart.org/content/sci-fi-level | Capas de fondo y primer plano fundidas; recorte de 1495×841 px desde x=1880; convertido a JPEG |
| `sprites/helix/*.png` | 8 Directional 2D Point and Click Male Character | DeMoNiCaTeD | [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | https://opengameart.org/content/8-directional-2d-point-and-click-male-character | Frames recortados de la hoja (40×62 px por celda) y escalados ×4 sin suavizado |

Los frames de `sprites/helix/` son una obra derivada y se distribuyen también bajo CC-BY-SA 4.0.

`sprites/david-glitch/` es una variante generada por código del sprite de David (tono girado y un fantasma desplazado). La aventura la usa hasta que se integre el glitch nuevo.

Pendiente de documentar: el origen y la licencia de los fondos de `/`, del sprite de David y de los ítems de `/` (ver `docs/phases/phase-18-story-demo/assets.md`).
