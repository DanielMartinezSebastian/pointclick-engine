# 0026-directed-scenes-stay-in-games

**Status**: accepted
**Date**: 2026-12-28

## Context

La fase 26 dejó para el final dos piezas que parecían repetidas en las dos aventuras portadas: las escenas dirigidas (BASS,
`sky/runtime.ts`; Queen, `director.ts` y `troupe.ts`) y la rutina de la portada (`createPair` y `createStroll`). La regla: si dos juegos
lo necesitan, al motor; pero primero, una comparación por escrito.

## Comparación

| | BASS | Queen |
|---|---|---|
| Quién manda | Cada personaje tiene su programa, que corre solo | Una escena dirige a todos, paso a paso |
| Dura | Siempre, también fuera de la sala y entre partidas | Lo que dura la escena |
| Se coordinan | Avisos entre personajes, con buzón y caducidad | No hace falta: hay un solo hilo |
| Los personajes son | NPCs del motor, que andan con rutas | Dibujos sueltos colocados a mano (`setPoses`) |
| Al guardar | Se apunta por dónde va cada programa | No se guarda a mitad de escena |
| Saltar | Se saltan frases | Se salta la escena entera, y ocurre todo lo que cambiaba |

Lo que comparten **ya está en el motor**: guiones en carriles, pausar y retomar por posición, `setPoses`, el telón, `lockInput`, y ahora la voz
con su salto (`useSpokenLine`). Lo demás es cómo contaba las cosas cada motor original, y viene en sus datos.

La portada: las dos eligen un sitio que se vea, van y hacen algo distinto de lo último. Son unas 15 líneas en cada una. El resto (los gestos, la
charla de Foster y Joey, la cuesta de Joe, la tubería) es de cada dibujo.

## Decision

1. Las escenas dirigidas y las portadas **se quedan en cada juego**.
2. Lo que un tercer juego necesite de verdad se sacará entonces, con tres casos delante. Candidato más probable: **saltar una escena entera
   dejando sus consecuencias**, que hoy solo tiene Queen.

## Consequences

- La fase 26 se cierra sin las tareas 09 y 10 como código.
- Un port nuevo empieza su director de cero, con los dos como ejemplo ([authoring/14](../authoring/14-porting-a-classic.md)).

## Alternatives considered

- **Un director común con los dos modos**: sería la suma de los dos, con más opciones que código ahorrado.
- **Un `createStroll` genérico**: tres funciones de cinco líneas y más parámetros que lógica.
