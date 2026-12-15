# Task 20.07 — La puerta de la habitación como hueco jugable

**Modelo**: sonnet, revisado por opus con capturas | **Blocks**: 10 | **Blocked by**: 05 (hecha); arte aprobado por el owner (Q-030 v1)

**Archivos permitidos**: `apps/web-demo/adventure-content/**`, `public/assets/adventure/background/` (exportar el arte con `assets-src/generated/postprocess.mjs`), el motor si hace falta (aditivo), `e2e/smoke-adventure.mjs`, docs del contrato y `authoring/01`. **No toques** nada de la mina ni `app/lab/foreground/**`, `lab-content/foreground/**` ni `public/assets/lab/foreground/**`: Codex trabaja ahí por encargo directo del owner.

## 🎯 Objetivo

Lo que pidió el owner: que el personaje pase por los huecos de las puertas, quede enmarcado y descubra lo que hay detrás. Primero, la puerta de la habitación: cuando se repara (`door.fixed`), deja de ser una textura plana y se abre a un pasillo que se ve por el hueco y se desplaza con la cámara.

## Arte

- `assets-src/generated/raw/room-hallway/v1.png`: el pasillo, más ancho que el hueco (márgenes para el parallax). Expórtalo a `public/assets/adventure/background/bg-room-hallway.jpg` con `postprocess.mjs bg`.
- Para la luz: la habitación ya tiene `-dark` y `-emissive`; el pasillo no. Usa `postprocess.mjs glow` para su emisiva (la lámpara y la ventana del pasillo) y, como versión oscura, la que dé el motor sin `dark` propio, o pide a opus un pedido de imagen si no queda bien.

## 📝 Instructions

1. Con `door.fixed`: el muro de la habitación es un plano (el fondo con el hueco de la puerta recortado por `mask`, `baseZ` en la línea del muro) y el pasillo es un plano vivo o normal detrás (`depth` < 0), como en `/lab/planes`. La capa `bg-room-door` actual (puerta entreabierta) deja de mostrarse o se adapta para que no tape el hueco. Antes de repararla, todo sigue como hoy (puerta plana, sin hueco).
2. El suelo continúa detrás del muro **solo** por el hueco. David puede entrar unos pasos en el pasillo y queda tapado por las jambas al cruzar. La salida al pueblo pasa a estar al fondo del pasillo (o al cruzar el umbral, si queda más claro); conserva `spawnPosition` de vuelta.
3. `camera.follow` moderado en la habitación, como en el heap, para que el pasillo se desplace dentro del hueco.
4. Luz: la lámpara del pasillo y su ventana como luces (perfil y tipo a tu criterio), coherentes con las de la habitación.
5. `smoke-adventure`: el paso de la habitación al pueblo sigue funcionando; añade una comprobación de que David queda tapado por la jamba al cruzar (píxeles, como en `smoke:planes`).

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes, uno a uno.
- [ ] Capturas: puerta sin reparar, reparada con el pasillo visible, David cruzando (tapado por la jamba), y dos posiciones de cámara.

## On Complete

Informe a opus (`pointclick`). Sin commit.
