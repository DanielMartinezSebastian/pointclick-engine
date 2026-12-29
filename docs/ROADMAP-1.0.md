# Hacia la 1.0

Investigación del 28-12-2026, pedida por el owner tras terminar *Beneath a Steel Sky* (BASS) y *Flight of the Amazon Queen* (Queen):
qué hemos aprendido, cómo se usa bien el motor hoy, qué hay que unificar y qué le falta para ser una librería profesional.

**La tesis.** El motor ya sabe *presentar* una aventura muy bien. Lo que no está maduro es el *modelo* de aventura: es estrecho donde los
clásicos piden más (tres verbos, sin regiones, la voz aparte) y está repartido entre el core, el renderer y las demos. La 1.0 consiste
sobre todo en **ordenar, ampliar tres puntos concretos y recortar**, más que en añadir.

## 1. Lo que dicen los datos

| | Hallazgo | Prueba |
|---|---|---|
| D1 | **Queen no usa el modelo del motor**: ni un hotspot, NPC, conversación o ranura de guardado suyos | 0 hotspots y 0 NPCs. Usa guiones para andar y cambiar de sala, `setPoses` y la cámara; lo demás es propio |
| D2 | **Una causa clara: solo hay tres verbos** | `type Verb = "look" \| "use" \| "talk"`. Queen tiene ocho, más «ir a» |
| D3 | **Más de la mitad del JavaScript es física que estos juegos no necesitan** | Rapier: 812 KB de los 1.942 que descarga Queen y de los 1.550 de BASS (comprimidos) |
| D4 | **API demasiado grande** | Core, 271 valores exportados, 82 sin uso fuera del paquete. Renderer, 125 y 70 |
| D5 | **La voz no es parte de `say`** | Los dos juegos escriben su bocadillo con voz, duración, salto y subtítulos |
| D6 | **No hay regiones de suelo** que se abran, se cierren o lancen algo al pisarlas, ni `onLeave` | 22 salas de Queen dependen de eso: `logic/walk.ts` y una tabla propia. Los muros sí tienen `when`; el suelo, no |
| D7 | **Se escribe en coordenadas de mundo** aunque el arte esté en píxeles | Los dos ports tienen su conversor sobre `sceneAuthoring`. El ejemplo mínimo coloca al jugador en `[3.08, 1.05, 13.44]` |
| D8 | **Lo que no está en el motor se arregla dos veces** | El salto del zoom (`05018c12`); los cortes entre salas; el guardado |
| D9 | **Estado global** | 13 almacenes de módulo y un único runtime: no caben dos juegos en una página |
| D10 | **Para una escena pequeña, el visor pesa demasiado** | Las dos portadas animadas pintan en su propio canvas 2D |
| D11 | **La mejor baza: jugar el juego entero sin pantalla** | BASS se termina con `createPlaythrough`; en Queen un explorador llega a los créditos con su propia lógica, y el motor representa sus 301 escenas |
| D12 | **Desde fuera, el proyecto parece parado** | En npm la última versión es la 0.4.0 |

## 2. Cómo usar bien el motor hoy

| Haz | Evita | Por qué |
|---|---|---|
| Escribir las posiciones en píxeles con `sceneAuthoring` | Números de mundo a mano | Cambiar el encuadre los rompe todos |
| Poner la lógica en marcas, ramas y guiones | Lógica en componentes | Es lo que permite el recorrido sin pantalla y el guardado |
| Tener el recorrido completo (`createPlaythrough`) **antes** que los gráficos | Probar solo en el navegador | Un puzle roto sale en segundos |
| `usePixelStage` para salas de pixel art | Un bucle de cámara propio | Ahí están resueltos el zoom, los dedos y la rueda |
| `act.changeScene(…, { transition })`, `act.cover` y `act.uncover` | Un telón propio | Espera a que la sala esté entera y no se queda cerrado si se cancela |
| `lane` para lo que ocurre a la vez; `interrupt` solo en su carril | Promesas y temporizadores sueltos | Se cancelan, se pausan y se reanudan |
| Una prueba por cada fallo visual, medida en fotogramas | «Se ve bien» | Es como se cazaron los cortes y el zoom |
| Si el juego trae sus propias tablas (como Queen), usar el motor **solo para presentar** | Meterlas a la fuerza en hotspots | Hoy es la vía correcta; con la 0.8 debería dejar de hacer falta |

El orden de trabajo para portar está en [authoring/14](authoring/14-porting-a-classic.md).

## 3. Qué hay que cambiar

### Unificar (simplifica lo que ya existe)

1. **Verbos libres.** El juego declara los suyos y cuál es el de cada botón; `look`, `use` y `talk` quedan como los de fábrica. Incluye
   «usar X con Y» y «dar X a Y» como la misma orden con dos cosas. *(D1, D2)*
2. **Suelo por zonas**: `walkable.areas`, con condición, escala propia y guion al pisarlas o al toparse con una cerrada. Recoge lo que hoy
   son `depthScale.zones`, las salidas por colisión y la tabla de Queen. *(D6)*
3. **`say` completo**: texto, voz, quién habla, dónde sale y cuánto dura, con saltar y subtítulos en un solo sitio. El aspecto, del juego. *(D5)*
4. **Un solo espacio para quien escribe: píxeles del fondo.** El mundo 3D queda por dentro. Con conversión para el contenido actual. *(D7)*
5. **Lo que queda de la [fase 26](phases/phase-26-adventure-kit/README.md)**: letra de mapa de bits, guardado, preferencias y `engine-ui`. *(D8)*

### Limpiar

6. **La física, opcional.** Andar, chocar y soltar cosas en una aventura se resuelve con polígonos, que el core ya tiene. Rapier pasa a una
   entrada aparte para escenas con volumen. Es la mejora que más nota quien juega en el móvil. *(D3)*
7. **Recortar la API**: tres círculos. *Pública* (documentada y estable), *avanzada* (`/advanced`, puede cambiar) e interna, sin exportar. *(D4)*
8. **Un juego por instancia**: `createGame()` con sus almacenes y el renderer por contexto. Es lo único que **rompe** código ajeno, así que
   tiene que ir antes de la 1.0. *(D9)*

### Añadir

9. **`create-pointclick-game`**: plantilla con una sala, un personaje, menú, guardado y recorrido de prueba. Interfaces de partida: dos
   botones y panel de verbos.
10. **Accesibilidad de base**: señalar todo lo que se puede tocar, jugar con teclado y mando, tamaño de letra y quién habla en los
    subtítulos. Hoy cada demo tiene un trozo distinto.
11. **`onLeave`** y cambio de personaje jugable.

## 4. Con quién nos comparamos

| | Qué es | Qué hace mejor | Qué tenemos nosotros |
|---|---|---|---|
| [BENNE](https://benne.games/) (0.1.4, [octubre de 2026](https://phaser.io/news/2026/10/benne-phaser-4-point-and-click-engine)) | **El rival directo**: web, TypeScript, MIT, sobre Phaser 4 | Editor en VS Code, verbos libres, plantillas, un comando para publicar en itch.io o Windows | Dos clásicos enteros portados, móvil, alta resolución con luz, cabe en una web React |
| [Adventure Game Studio](https://adventuregamestudio.github.io/ags-manual/Feature_Rooms.html) | La referencia clásica | Editor completo; hotspots, suelos, **regiones** y oclusiones como piezas de primera | Web y móvil sin exportar |
| [PowerQuest](https://powerquest.powerhoof.com) (Unity) | 2D, con más de 80 juegos | Plantillas de nueve verbos y de dos clics; guardado automático | Sin Unity |
| [Popochiu](https://github.com/carenalgas/popochiu) (Godot) | Plugin inspirado en los dos anteriores | Asistente de inicio, varias interfaces listas, importa de Aseprite | Contenido como datos, que se valida y se prueba solo |
| [Adventure Creator](https://adventurecreator.org/) (Unity) | 2D, 2.5D y 3D | Gestor de textos, voces y traducciones | Ligero y abierto |

Coinciden en cuatro cosas que nos faltan: **verbos o interfaz libres, regiones, plantillas para empezar y un editor propio**. Nadie anuncia
la nuestra: **el juego se juega solo y dice dónde se atasca**. Sumado a que el contenido son datos, es lo que permite portar deprisa y
trabajar con agentes de IA. Es el mensaje con el que presentarse. No conviene perseguir a BENNE en su terreno (pixel art a 320×240 con
editor), sino ser *la librería para meter una aventura en cualquier web, probada de principio a fin*.

## 5. Camino

| Versión | Tema | Contenido (puntos de la sección 3) | Se da por hecha cuando |
|---|---|---|---|
| **0.7.0** | Publicar lo que hay | Nada nuevo; probar en un móvil real | Está en npm y `smoke:consumer` pasa con el paquete descargado |
| **0.8** | El modelo de aventura | 1, 2, 3, 11 y el resto de la fase 26 (letra, guardado, preferencias) | Queen usa los verbos y las zonas del motor, y se borran `logic/walk.ts` y `saves.ts` |
| **0.9** | Ligera y limpia | 4, 6, 7, 8 y `engine-ui` | Un juego 2D baja menos de 800 KB de JavaScript; dos juegos conviven en una página; API pública por debajo de 150 nombres |
| **1.0-rc** | Que lo use otra persona | 9 y 10, documentación con ejemplos vivos | Un tercer juego corto hecho **solo con los paquetes y la documentación**, sin tocar el motor |
| **1.0** | Congelar | Correcciones y guía de migración | Un mes sin cambios en la API pública |

**Después de la 1.0**, porque suman sin romper nada: servidor MCP, editor visual como producto, renderer 2D sin Three.js, importar de
Aseprite, empaquetar para escritorio.

**No haremos**: multijugador, mundos 3D abiertos (hay escenas con volumen, no un motor 3D), ni nuestro propio lenguaje de guiones: TypeScript con `act.*` ya se autocompleta y se valida.

### Hecho (28-12-2026, sin publicar)

- **1, verbos libres**, con «dar X a Y», respuesta por defecto y preferido por objeto. Queen los declara y lleva con ellos su orden; las 866 órdenes siguen en
  su tabla, que es su contenido.
- **2, suelo por zonas** (`ground.areas`): cerradas, con altura, con guion o puentes ([ADR-0025](decisions/0025-floor-areas-and-volume.md)). El suelo de Queen es de cajas
  enlazadas: su `logic/walk.ts` es ahora `walkBoxes`, del motor.
- **3, `say` completo**: la voz es parte de la frase, y manda sobre lo que dura. Los tres bocadillos usan lo mismo.
- **4, escribir en píxeles**: es lo que enseñan la guía, los README, el ejemplo mínimo y la plantilla; `sceneSpace` convierte lo que ya estaba en mundo.
  Los datos guardados siguen en mundo ([ADR-0019](decisions/0019-pixel-author-space.md)).
- **5, fase 26**: letra de mapa de bits, preferencias, pantalla completa, guardado con formato propio y `engine-ui` (menús, pantallas antiguas,
  puntero). Las escenas dirigidas y la portada se quedan en cada juego ([ADR-0026](decisions/0026-directed-scenes-stay-in-games.md)).
- **7, API recortada** a 116 nombres estables; lo demás, en `/advanced` ([ADR-0027](decisions/0027-public-and-advanced-api.md), [guía](releases/migration-0.9.md)).
- **8, varios juegos en una página** (`isolated`), sin romper nada ([ADR-0028](decisions/0028-game-scopes.md), [guía](authoring/17-several-games.md), `/lab/several-games`).
- **9, `create-pointclick-game`**: una aventura corta que se termina, con menús, guardado, teclado y su prueba. `npm run smoke:create` la crea y la juega.
- **10, accesibilidad**: `accessible`, `revealHotspots`, mando (`useGamepad`) y tamaño de letra (`textScale`) ([guía](authoring/16-players-and-accessibility.md)).
- **11, `onLeave` y varios personajes jugables** (`players`, `act.playAs`).
- **6, física opcional** ([ADR-0024](decisions/0024-swappable-physics.md)): BASS baja de 1.550 a 732 KB; Queen, de 1.942 a 1.124.
- **Fuera del plano**: cámara propia, personajes de mallas, escaleras y sombras ([guía](authoring/15-floor-areas-and-volume.md), `/lab/stage-3d`).

- [Guía para pasar a la 0.7](releases/migration-0.7.md).

**Con esto está completo lo previsto para la 0.9.** Faltan publicarla y probarla en móviles reales.

## 6. Riesgos

- **Generalizar sobre dos clásicos de los noventa.** El tercer juego debería ser original y moderno (dos botones, alta resolución).
- **El editor.** Es lo que más ofrece la competencia y lo que más esfuerzo se lleva. Primero la plantilla y la validación; el editor, detrás.
- **La 0.9 toca los cimientos** (física e instancias). Las dos aventuras y sus recorridos completos son la red: ningún paso se da por bueno
  si alguna deja de terminarse.

## 7. Decisiones del owner

1. **¿Publicar la 0.7.0 ya?** Recomendado. Llevar a npm lo que hay no compromete la 1.0, y la versión visible es la 0.4.0.
2. **¿Se acepta romper la API en la 0.9** para tener instancias y física opcional? **Sí** (28-12-2026). Era lo recomendado: después de la 1.0 costaría una 2.0.
3. **¿Qué tercer juego?** Recomendado: uno propio, corto, que además pueda enseñarse y venderse sin depender de personajes de otros.
