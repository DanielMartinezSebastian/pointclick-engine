# Phase 18 — Plan de arte con imagegen

**Estado**: aprobado en lo esencial por el owner el 2026-12-14: **se rehace todo el arte de `/adventure` salvo David**. Pendiente: aprobar el piloto (tarea 06).
**Herramienta**: skill `imagegen` de Codex CLI (`~/.codex/skills/.system/imagegen`), modo integrado `image_gen`, sin `OPENAI_API_KEY`. Claude la lanza con `codex exec` y revisa cada salida.

Sustituye al paso 6 del plan del [README](README.md) y deja obsoleto [assets.md](assets.md) para la aventura. Los fondos y sprites de `/` no se tocan.

## Por qué

La aventura se juega entera, pero cada escena es de un juego distinto: habitación en pixel art, pueblo pintado con marca de agua ajena, mazmorra de concept art, laboratorio de cómic CC-BY, volcán vectorial, iconos medievales de 32 px y Helix a 64 px escalado ×4. Además el arte prestado obliga a chistes de compromiso ("el pack de iconos era gratis", "o un colmillo") y no muestra lo que la historia cuenta: ni la puerta sin transición, ni la contraseña 403, ni la fuga del heap.

Con imagegen cada fondo puede **contar su puzzle**: la temática deja de ser fantasía medieval genérica y pasa a ser concreta, **el interior de una demo de motor a medio hacer**.

## Dirección de arte

**Ancla única**: `sprites/david/david_idle.png` (pixel art, 93×255, contorno oscuro, sombreado por bandas). Se pasa como referencia en todas las llamadas. El primer fondo aprobado (la habitación) se convierte en segunda ancla.

**Bloque de estilo** (fijo, en `assets-src/generated/style.md`, encabeza cada prompt):

- Pixel art de alta resolución de aventura gráfica de los 90 modernizada, mismo tamaño de píxel y contorno que David, sombreado por bandas, sin degradados fotográficos ni pinceladas.
- Cámara común: frontal, ligeramente picada, pared del fondo en el tercio superior, suelo transitable desde ~55 % de la altura hasta abajo y despejado en el centro.
- Sin personajes, sin marcas de agua; solo los rótulos indicados, cortos y en mayúsculas.
- **Lenguaje visual del mundo**: es una demo sin terminar. Se repite en todas las escenas, con mesura: texturas magenta y negra de "falta textura", cajas grises con etiqueta `PLACEHOLDER`, aristas en wireframe donde algo no se llegó a pintar, cajas de colisión cian translúcidas, notas `TODO`.
- Acento de color por escena para orientarse: habitación verde azulado, pueblo ámbar, backlog violeta, motor cian, heap naranja.

## Escenas (fondos 16:9, final 1920×1080, cámara fija)

| Id | Escena y tema | Qué cuenta la imagen | Hotspots y salidas que deben verse |
|---|---|---|---|
| `bg-room` | **Habitación de David, escena tutorial**. El primer nivel que se hizo, el más pulido… casi | Una habitación de gamer acogedora con costuras: la puerta es una textura plana pintada en la pared, sin pomo ni marco en relieve; una esquina del techo en wireframe | Ordenador en el escritorio a la izquierda con un log rojo en pantalla; cama a la derecha (el punto y coma se ve bajo la almohada); la puerta plana al fondo centro |
| `bg-town` | **`test_town`, el pueblo de prueba**. Hecho copiando y pegando el mismo asset | Tres casas idénticas en fila, un árbol con la textura magenta, una marca de spawn pintada en el suelo, un círculo de huellas gastado donde el glitch da vueltas | Casa de David abajo a la izquierda (salida); entrada de mina a la izquierda con arco de piedra, cartel `403 FORBIDDEN` y un teclado numérico; portón a la derecha con cinta `WIP` (salida al motor); hueco centro-derecha para el glitch |
| `bg-backlog` | **El backlog**. Sótano-almacén de lo que nunca se hizo | Cajas selladas `TODO`, `FIXME`, `WONTFIX`; una pancarta `v2.0` con telarañas; un cartel `MULTIPLAYER` tachado; sprites descartados apilados | Pedestal con la etiqueta `imported_asset_FINAL_v3` donde espera el NPC importado; sitio despejado para el cubo y el saco de café en el suelo; escalera de vuelta al pueblo |
| `bg-engine` | **La sala de máquinas del motor**. El bucle del juego visto por dentro | Engranajes grandes, un suelo con la rejilla del pathfinding pintada, tubos con datos que fluyen, un reloj de `60 FPS` | Consola de build al fondo centro con palanca `BUILD` y pantalla con `2 ERRORS`; interfono en la pared derecha con placa `PROGRAMADOR` y botón; salida izquierda al pueblo; trampilla `HEAP ↓` a la derecha |
| `bg-heap` | **El heap**. La memoria del juego como caverna volcánica | La lava son bytes hexadecimales incandescentes; columnas de roca hechas de bloques de memoria apilados; objetos sin referencia flotando a la deriva | Tubería rota con la etiqueta `malloc()` en la roca centro-derecha que gotea lava (lugar del cubo); escalera de vuelta arriba |
| `bg-ending` | **El mundo real**. El escritorio del Programador, de madrugada | La única imagen fuera de la demo: el Programador dormido sobre el teclado, café frío, monitor con `BUILD OK` y la aventura en pantalla | Fondo de los créditos; sin hotspots |

**Variantes de estado** (edición sobre el fondo aprobado, mismo encuadre): `bg-room-door` (la puerta ya tiene relieve y pomo), `bg-heap-bucket` (cubo bajo la fuga), `bg-engine-ok` (pantalla en verde). Si el motor no cambia de fondo por flag, se hacen como sprite superpuesto (lo decide la tarea 10).

### Lo que admite el motor hoy (revisado el 2026-12-14)

- **Fondo por estado: no.** `GameScene.background` es una cadena fija y no hay capas decorativas condicionales.
- **`placeItem` sí, pero con el tamaño de un ítem.** Sirve para el cubo bajo la fuga (`placeItem` con `canPickup: false`), no para una puerta ni una pantalla.
- **NPC usado como decorado: funciona, pero es un apaño.** Un `CharacterDefinition` admite cualquier `size`, y `visibleWhen` se recalcula al cambiar el estado. Así es como se pinta hoy el glitch liberado. Con una caja de click mínima no roba clicks, pero se escala con la profundidad y cuadrarlo con los píxeles del fondo es delicado.
- **Clip de una sola vez: no.** Un NPC solo tiene reposo (el primer frame, quieto) y habla, y ninguna acción lanza una animación. El desvanecerse del NPC importado y un reposo animado del glitch (parpadeo) no se pueden reproducir sin una primitiva nueva.

**Propuesta**: una primitiva aditiva `overlays?: { image: string; when?: Condition }[]` en la escena, con capas a pantalla completa del tamaño del fondo pintadas encima de él. Las variantes de estado se generan como edición del fondo y el postproceso deja solo la diferencia como PNG transparente de 1920×1080. Es un campo opcional nuevo, pero toca los tipos públicos, así que necesita el visto bueno del owner (y su issue, según CLAUDE.md). Sin ella, la puerta y la consola se hacen como NPC-decorado y el cubo con `placeItem`.

Mientras no se decida, el desvanecerse y el reposo animado quedan fuera del alcance: se generan los frames, pero no se integran.

## Personajes

| Id | Qué | Frames |
|---|---|---|
| `david` | Se conserva tal cual | — |
| `glitch` | **Nuevo**: la copia en bucle de David, generada por edición del idle de David: mismo personaje con aberración cromática, filas de píxeles desplazadas y una sombra duplicada. Así el chiste se lee aunque no se haya visto a David | idle, habla (4) |
| `imported` (sustituye a `helix`) | **Nuevo**: el héroe de un RPG de 8 bits importado por error. Pixel art deliberadamente más grueso, todavía con su barra de vida y su nombre flotando encima | idle, habla (4), desvanecerse (3) |
| `programmer` | Voz en el juego; aparece solo en `bg-ending`. El interfono lleva su placa | — |

Ningún NPC camina: no hace falta ciclo de paseo, lo que imagegen hace peor. Primero se aprueba el idle frontal y los demás frames se generan por edición sobre él. Altura final proporcional a David (255 px).

## Ítems (PNG 64×64 con transparencia)

Se generan en una sola hoja de 10 en rejilla, para que compartan luz y contorno, y se recortan:

| Id | Aspecto concreto |
|---|---|
| `duck-beak` | Pico naranja de un pato de goma, solo el pico, con la costura del molde |
| `semicolon` | Un punto y coma de piedra pulida, del tamaño de una mano |
| `sticky-note` | Pósit amarillo arrugado con `0xC0FFEE` a mano |
| `empty-mug` | Taza blanca con el logo del motor y un cerco de café seco |
| `coffee-beans` | Saco pequeño de café en grano con la etiqueta `JAVA` |
| `coffee` | La misma taza llena de café frío, sin vapor |
| `null-pointer` | Cursor de ratón gris y apagado con `NULL` grabado |
| `valid-pointer` | El mismo cursor, blanco y brillante, apuntando |
| `break` | Tecla de teclado `BREAK` con un mango: medio tecla, medio piqueta |
| `bucket` | Cubo metálico abollado con la etiqueta `GC` |

## UI y extras

Icono de mochila para el inventario, cursor propio de 32 px (mano y lupa) y tarjeta de título sin texto (el título lo pone el HTML) con David ante la puerta plana.

## Pipeline

1. **Prompts en el repo**: `apps/web-demo/assets-src/generated/prompts/<id>.md` = bloque de estilo + tema + hotspots. Cualquier asset se puede regenerar.
2. **Generación**: `codex exec` desde la raíz con la skill `imagegen`, las anclas como referencia y el prompt. Salida en bruto en `assets-src/generated/raw/<id>/vN.png`, fuera de git.
3. **Postproceso** (`assets-src/generated/postprocess.mjs`): fondos recortados a 16:9 y escalados a 1920×1080; ítems por rejilla, recortados y reducidos a 64×64 sin suavizado; frames de NPC en un lienzo común, alineados por los pies. Se prueba en el piloto la reducción ×1/3 + ampliación sin suavizado para igualar el píxel.
4. **Revisión**: hoja de contacto por asset con David superpuesto a escala real; se rechaza si cambia el estilo o la cámara o falta un hotspot. Después, captura en el juego.
5. **Integración**: rutas nuevas en `adventure-content/` y geometría rehecha por escena con capturas.

## Riesgos

- **Deriva de estilo**: anclas en cada llamada y piloto aprobado antes de producir el resto.
- **Rótulos mal escritos**: los textos son cortos; si uno falla tras dos intentos, se pinta como sprite encima.
- **Exceso de chistes visuales**: el lenguaje de "demo rota" se limita a 2–3 detalles por escena; los hotspots tienen que leerse antes que los chistes.
- **Perspectiva que no casa con el suelo del motor**: la geometría se rehace por escena; además se corrigen antes los fallos del movimiento (tarea 09).

## Licencias

Las imágenes generadas se documentan en `LICENSES-art.md` como generadas con OpenAI `image_gen` a partir de los prompts del repo. Al terminar, `/adventure` no usa ningún asset de terceros salvo el audio; queda pendiente documentar el origen del sprite de David.

## Tareas

[06](tasks/06-style-pilot.md) piloto → [07](tasks/07-backgrounds.md) fondos y [08](tasks/08-characters-items-ui.md) personajes, ítems y UI en paralelo; [09](tasks/09-movement-fixes.md) movimiento, en paralelo con todo → [10](tasks/10-art-integration.md) integración → [11](tasks/11-art-gate.md) gate.
