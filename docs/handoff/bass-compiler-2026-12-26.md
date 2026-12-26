# BASS: cómo se generan las salas desde los guiones originales

Todo lo que va del nivel industrial (sala 5) a los créditos se genera. Solo están hechas a mano las salas 0 a 4 (`bass-opening`, `workshop`, `machine`, `furnace`).

```
guiones originales ──► tools/compile-lib.mjs + build.mjs ──► sky/<bloque>.json ──► load.ts ──► escenas del motor
                       (fuera de git)                                              runtime.ts: rutinas, avisos, sonidos
```

- Herramientas: `C:/COMPARTIDO/bass-ref-local/tools/`. Regenerar un bloque: `bash b.sh <industry|belle|park|under|linc>` (unos 5 s; no con el servidor o un build en marcha, porque borra y rehace los PNG).
- Configuración por bloque: `tools/blocks/<bloque>.json`. Pantallas que no coinciden con las del juego: `tools/screens.json`.
- Para leer un guion: `bash f.sh <número>`; quién cambia una variable: `bash f.sh v <variable>`; lo generado: `bash f.sh p <bloque> <sala o rutina>`.
- `node lint.mjs` busca bucles que no pueden acabar.

## Marcas del estado

| Marca | Qué dice |
|---|---|
| `v.<variable>` | variable del juego original |
| `p.<id>` | dibujo que enseña un objeto o un personaje: `secuencia`, `secuencia$` (último fotograma), `secuencia~` (en bucle), `f<fotograma>@x,y` |
| `m.<id>`, `h.<id>`, `k.<id>` | se puede pulsar; el personaje no se dibuja; está muerto o parado |
| `l.<id>`, `at.<id>` | sala del personaje; sitio del objeto que se mueve |
| `n.<id>`, `a.<id>`, `b.<id>` | nombre, guion de acción y rutina cuando dejan de ser los de partida |
| `y.<id>`, `f.<id>.<campo>` | último aviso recogido; otros campos del compact |
| `foster.set`, `foster.deck` | aspecto de Foster (0 pequeño, 1 normal, 2 traje, 3 LINC); sitio especial en el que está |
| `sky.routines` | por dónde va cada rutina al guardar |

## Decisiones que conviene conocer

- **Rutinas encadenadas.** Un personaje que cambia de guion (`fnSetAlternate`) no vuelve: se genera otra rutina y `sky.goto` pasa a ella. Dentro de `fnGetTo` o `fnStartSub` solo cambia ese trozo, así que ahí se copia.
- **Avisos** (`fnSendSync`). Duran un ciclo, como en el original. En una escena sin control esperan a quien viene de camino, porque aquí se pueden saltar las frases. Los que se mandan en bucle no se guardan. Un aviso solo despierta al guion que está corriendo, no a uno cancelado.
- **Quien recorre salas** (`roam`: Danielle, Spunky, el robot médico, Ken): la sala sale del suelo en el que está (`f.<id>.place`). Acercarse a otro lo decide `sky.near`.
- **Sitios especiales** (`PLACES` en `build.mjs`): pasarelas, sillas, subido a una caja, con la tapa en las manos, en el pozo o en la cornisa. El camino a cada cosa depende de `foster.deck`.
- **Zonas que cambian.** Un objeto puede tener varias zonas: `id`, `id@1`... según dónde esté o el tamaño que tenga.
- **Mirar por una rejilla** (`look_through`): cualquier clic vuelve. Lo recoge la interfaz (`LincTerminal.tsx`).
- **Primer plano del padre.** En el original es la sala 81 con otro fondo y otros colores; aquí es la escena 83.
- **Protección anticopia.** El terminal de Seguridad pide un código del manual impreso. Se acepta cualquiera, como hace ScummVM.

## Cómo se comprueba

1. **Sin navegador, entero:** `BASS_PLAYTHROUGH=1 npx vitest run demo-content/bass-full/sky/playthrough.test.ts` en `apps/web-demo`. Los pasos están en `sky/playthrough.steps.txt` y sirven también de guía para jugar.
2. **En el navegador, a tiempo real:** `output/browse.mjs` (fuera de git) ejecuta los mismos pasos en Chromium y deja una hoja de fotos por tramo. Hizo falta: varios fallos solo aparecían ahí (ver [errores que se repiten](bass-error-patterns-2026-12-25.md)).

El recorrido empieza al salir del horno. La apertura, el taller y el horno tienen sus propias pruebas y su smoke.
