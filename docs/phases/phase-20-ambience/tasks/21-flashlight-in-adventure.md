# Task 20.21 — La linterna en la aventura

**Modelo**: sonnet, revisado por opus | **Blocks**: 20 | **Blocked by**: 19

**Archivos permitidos**: `apps/web-demo/adventure-content/**` (ítem, textos, escenas), `apps/web-demo/public/assets/adventure/`, `packages/engine-renderer-r3f/src/**` y `packages/engine-core/src/**` si hace falta (aditivo), `apps/web-demo/app/adventure/**` solo si la interfaz lo necesita, `e2e/smoke-adventure.mjs`, `docs/authoring/06-ambience.md`. Lee, sin modificar, `app/lab/flashlight/**` y `lab-content/flashlight/**` (C-012 de Codex).

## 🎯 Objetivo

El owner (2026-12-15): las columnas de la mina son assets que **proyectan sombra cuando la linterna las ilumina**. La linterna existe solo en `/lab/flashlight` (C-012): hay que llevarla a la aventura como objeto, en la mano de David, con su cono y sus sombras (20.19).

## 📝 Instructions

1. **Ítem `flashlight`**: icono, nombre y textos en los idiomas de la aventura. **Dónde se consigue (propuesta por defecto, el owner puede cambiarla)**: encima de las cajas TODO de la entrada de la mina; al cogerla, David comenta que dentro está oscuro. Encender y apagar: «usar» la linterna desde el inventario. Si el owner decide otro sitio, se cambia solo el contenido.
2. **En la mano**: los cuatro sprites de C-012 (`public/assets/lab/flashlight/flashlight-*-v2.png`, cópialos a `public/assets/adventure/`) y sus anclajes por frame (`hand-anchors.json`). Generaliza en el renderer lo que haga falta de `HandheldSprite.tsx` como un **objeto en la mano** opcional del jugador (dato en la configuración, no código del laboratorio), con los dedos por encima de la empuñadura y el orden por dirección.
3. **Luz**: `playerLight` de foco que sale de la punta (como en el laboratorio), con `when` = la linterna está encendida y la lleva David. Hace sombra con los planos que tengan `castShadow` (20.19). El destello de la lente (lens flare de C-012) queda para después: no lo integres.
4. **David iluminado por su linterna** (pulido pendiente «David oscuro con su linterna»): usa el rebote cálido cercano que probó Codex, dentro del límite de luces por calidad.
5. Partida: el estado de la linterna (cogida, encendida) se guarda y se recupera.

## ✅ Success Criteria

- [ ] Validación de nivel 1 (contenido y motor: `smoke-adventure` con coger, encender y apagar la linterna; `smoke:lighting` + `smoke:planes` si tocas el motor). Resultado literal.
- [ ] Capturas de David con la linterna en las cuatro direcciones en la mina, encendida y apagada.

## On Complete

Informe a opus (`pointclick`). Sin commit.
