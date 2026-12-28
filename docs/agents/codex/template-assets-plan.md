# Plan de assets para las plantillas de `create-pointclick-game`

Plan del 28-12-2026 (pedido del owner) para que Codex genere el arte de las plantillas de inicio (punto 9 de la sección 3 y tarea P8 de
[ROADMAP-1.0](../../ROADMAP-1.0.md)). **Es un plan, no una cola**: ningún pedido está en `[ ]` hasta que las plantillas estén definidas (paso 0).
Los pedidos van en `apps/web-demo/assets-src/generated/QUEUE.md`, con las reglas de [CODEX.md](../../../apps/web-demo/assets-src/generated/CODEX.md).

## Trabajo iniciado (28-12-2026)

El [borrador del paso 0](template-assets-step-0.md) concreta historia, interfaces, escala, biblia de estilo y contrato de archivos.
Incluye el primer prompt y las coordenadas para comprobarlas con `sceneAuthoring`. **Revisado el 28-12-2026, aprobado con cambios**
(apartado «Revisión de Claude»). T-001 está abierto en la cola; T-002..T-013 siguen en `[-]`.

## Objetivo

Que quien instale la plantilla vea una aventura **completa, original y bonita desde el primer minuto**, sin depender de arte de nadie. Por eso:

- **Todo original.** Ningún personaje, nombre ni lugar de otro juego. Las plantillas se podrán enseñar, regalar y vender.
- **Alta resolución con pixel art moderno** (como el resto del motor), no 320×240. Es lo que nos distingue de BENNE.
- **Cada plantilla es una aventura de tres salas y unos diez minutos**, con puzle, conversación, objeto combinable y final. El arte sirve a esa historia.
- **Fácil de sustituir.** Nombres de archivo y tamaños fijos y documentados: quien use la plantilla cambia los dibujos sin tocar el código.

## Paso 0 — lo que tiene que existir antes (lo decide opus con el owner)

1. Las plantillas que habrá. Propuesta: **A, dos botones** (moderna: clic para mirar y usar) y **B, verbos** (clásica, ocho verbos). La misma historia y el mismo arte para las dos; solo cambia la interfaz.
2. La historia corta de la plantilla (una página): lugar, protagonista, tres salas, el puzle y el final.
3. La resolución lógica de las salas y la escala del personaje (por ejemplo 640×360 con Joe-like de ~80 px). Debe pasar por `sceneAuthoring`.
4. Una **biblia de estilo propia** `style-template.md`, junto a `style.md`. No reutilizar la de la demo «No es un bug, es una feature»: tiene guiños internos que no pertenecen a una plantilla.

**Estado real de la plantilla (aviso del agente de investigación, 28-12-2026):** `packages/create-pointclick-game/template` ya existe, con fondos de **1920×1080** en `public/art`, posiciones con `sceneAuthoring`, **dos salas** y arte provisional en SVG. Por eso el punto 3 parte de 1920×1080 (no de 640×360) y hay que decidir si la plantilla pasa de dos a tres salas o los pedidos T-005/T-006 se reducen a una sala.

Hasta que existan 1–4, todos los pedidos de abajo van en `[-]`.

## Qué hay que generar (por plantilla)

| Bloque | Piezas | Notas |
|---|---|---|
| **Salas** | 3 fondos, uno por sala; un acento de color distinto cada una | Sin personas. Suelo caminable legible desde ~55 % de la altura. Mismas reglas de cámara que `style.md` |
| **Protagonista** | Hoja de sprites: quieto, andar (4 direcciones: norte, este, sur, oeste con espejo si vale), hablar, coger | Base: una imagen de referencia aprobada primero; el resto, por edición de esa |
| **Personajes secundarios** | 2 (uno que habla, uno que da una pista) | Quieto, hablar. Mismo estilo y escala |
| **Objetos** | 6–8 objetos de inventario y de escena | Sobre magenta para recortar, como la hoja de objetos del bosque (F-058). Un icono pequeño y el dibujo en la sala de cada uno |
| **Interfaz** | Cursor (normal, mirar, usar, hablar), marco de inventario, 8 iconos de verbo, botón de menú, fondo de diálogo | Para la plantilla B hacen falta los iconos de verbo; la A solo cursor y marco |
| **Portada** | Fondo de título y logotipo de la plantilla | Texto solo el pedido, mayúsculas, deletreado como se dé |
| **Para el README y la web** | Una captura compuesta de cada sala con el protagonista, y un fondo ancho para la cabecera | Sirven a las tareas P6 y P7 |

Cantidad aproximada: 3 fondos + 1 portada + 1 cabecera, 1 protagonista (unos 40 fotogramas) + 2 secundarios (unos 12 cada uno), 8 objetos, unos 20 elementos de interfaz.

## Cómo se hace (para que salga coherente)

1. **Primero, una sola imagen de referencia por pieza** y se aprueba. Nada de generar la hoja entera sin referencia aprobada.
2. **Protagonista antes que fondos**: define la escala. Los fondos se hacen con su altura de suelo ya pensada para ese personaje.
3. **Una sala cada vez, en orden**; el fondo aprobado de la sala 1 es referencia de paleta (no de contenido) para la 2, como en `style.md`.
4. Los sprites **nunca** usan un fondo como referencia (regla de `CODEX.md`).
5. **Una llamada por variante y por fotograma**; los fotogramas del mismo gesto, por edición del anterior.
6. Si sale texto mal escrito o una persona en un fondo, se anota en «Desviaciones» y se repite. No se retoca a mano.

## Pedidos propuestos

Numeración `T-NNN`, a continuación del último de la cola. Todos en `[-]`.

| Id | Pieza | Depende de |
|---|---|---|
| T-001 | Protagonista: imagen de referencia (quieto, de frente) | Paso 0 |
| T-002 | Protagonista: andar, 4 direcciones | T-001 aprobado |
| T-003 | Protagonista: hablar y coger | T-001 |
| T-004 | Sala 1 (fondo) | T-001 |
| T-005 | Sala 2 (fondo) | T-004 |
| T-006 | Sala 3 (fondo) | T-004 |
| T-007 | Secundario 1 (quieto y hablar) | T-001 |
| T-008 | Secundario 2 (quieto y hablar) | T-001 |
| T-009 | Hoja de objetos (sobre magenta) | T-004 |
| T-010 | Cursores y marco de inventario | — |
| T-011 | Iconos de verbo (plantilla B) | T-010 |
| T-012 | Portada y logotipo | T-004 |
| T-013 | Cabecera y capturas para README y web | T-004..T-006 y la plantilla funcionando |

## Cómo se aprueba

Lo revisa opus con estas tres comprobaciones, cada una con una imagen:

1. **Coherencia**: el protagonista junto a cada fondo y a los objetos, a su escala real.
2. **Legibilidad en pequeño**: cada objeto y cada icono, a su tamaño de juego y a un móvil.
3. **Corte limpio**: los recortes sobre magenta, sin halo, y la transparencia correcta.

Un asset no se considera aprobado hasta que **la plantilla corre con él** (`npm run smoke` de la plantilla) y se ha visto en pantalla.

## Dónde van los archivos

- Crudos: `apps/web-demo/assets-src/generated/raw/<id>/vN.png` (como siempre).
- Aprobados: `apps/web-demo/assets-src/templates/<plantilla>/`, y la plantilla los copia a `public/` con nombres fijos (`room-1.png`, `player.png`, `items.png`, `cursor-look.png`…). La lista exacta se escribe al cerrar el paso 0.
- Un `LICENSE-ASSETS.md` que diga que el arte es original, generado con IA y revisado por el autor, y con qué licencia se entrega (libre, decidido por el owner el 28-12-2026; ver «Decisiones»).

## Decisiones del owner (28-12-2026)

1. **Licencia del arte: libre.** Se entrega con una licencia libre (propuesta: CC0 o CC BY 4.0; cerrar cuál al escribir `LICENSE-ASSETS.md`, con la misma para todo el arte de las plantillas).
2. **Se dice que el arte está generado con IA**, en el README, en `LICENSE-ASSETS.md` y en la web, sin matices.
3. **Una sola historia y el mismo arte para las dos interfaces** (dos botones y verbos); solo cambia la interfaz. Así el arte es la mitad.
