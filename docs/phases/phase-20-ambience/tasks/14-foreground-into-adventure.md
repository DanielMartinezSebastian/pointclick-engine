# Task 20.14 — Las piezas de primer plano del laboratorio, en la aventura

**Modelo**: sonnet, revisado por opus | **Blocks**: 10 | **Blocked by**: 12

**Archivos permitidos**: `apps/web-demo/adventure-content/**`, `public/assets/adventure/background/`, el motor si hace falta (aditivo), `e2e/smoke-adventure.mjs`. Lee, sin modificar, `app/lab/foreground/**`, `lab-content/foreground/**` y `public/assets/lab/foreground/**` (Codex, por encargo del owner).

## 🎯 Objetivo

El owner (2026-12-15): Codex está preparando en `/lab/foreground` objetos y capas de primer plano; **ir pasándolos a `/adventure` y colocando sus luces**. Preparados a fecha del commit 26aae7d (ver el README del laboratorio):

| Escena | Piezas |
|---|---|
| adv-backlog | Cajas con libros (abajo a la izquierda) y estantería vista por detrás (borde derecho), con huecos que dejan ver a David |
| adv-engine | Panel de control visto por detrás (izquierda) y bobinas de cable (derecha, bajas) |
| adv-heap | Las rocas inferiores del propio fondo, recortadas, con el suelo reconstruido detrás |

## 📝 Instructions

1. Para cada escena, lleva las piezas tal como están en el laboratorio (`lab-content/foreground/<escena>.ts` dice dónde y cómo): planos que tapan siempre a David (o por `baseZ` si así lo decidió el laboratorio), con su parallax si la escena tiene seguimiento.
2. Ajusta la zona transitable (20.12) para que David pueda pasar por detrás donde el laboratorio lo prevé, sin meterse en paredes.
3. **Luz**: las piezas reciben la luz de la escena (sus capas `dark`/`emissive` si existen o, si no, la del motor); comprueba que no quedan más claras u oscuras que el fondo a su lado. Revisa y, si hace falta, recoloca las luces de la escena (lo de la 20.04) para que sigan saliendo de sus fuentes con las piezas delante.
4. Comprueba los hotspots y las salidas que queden detrás de una pieza: se tienen que poder usar.
5. Si Codex prepara después piezas para el pueblo o la habitación, el owner o opus te pasarán otra ficha.

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes, uno a uno.
- [ ] Capturas de las tres escenas con David delante y detrás de cada pieza, con luz.

## On Complete

Informe a opus (`pointclick`). Sin commit.
