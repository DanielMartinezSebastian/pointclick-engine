# Fase 23: coche y cinemática en una mini ciudad

**Estado:** preproducción de assets; implementación del reproductor pendiente.
**Pedido:** owner, 2026-12-22. **Planificación/assets iniciales:** Codex.
**Objetivo:** ejemplo conceptual de animación, cámaras y luz dinámica con estética pixel art y geometría 3D sencilla.
**Estimación:** desglosar al activar cada tarea; dividir tareas mayores de 2–4 horas.

## Orden y alcance

Adventure es la primera demo y debe cerrarse antes de integrar otra experiencia
en el runtime. La demo pixel perfect es la siguiente entrega prevista. El arte,
la mini ciudad y la planificación de esta cinemática pueden prepararse ahora sin
tocar el trabajo de iluminación/editor en curso.

No se construirá una ciudad abierta ni un simulador de conducción: un recorrido
corto, cinco edificios y un pórtico, un coche y cuatro planos bastan para mostrar
las capacidades. Ruta propuesta `/demos/city-cinematic`, todavía inexistente.

## Dirección

Noche legible, ladrillo apagado, hormigón frío y coche azul petróleo. Texturas
pixeladas sobre volúmenes sencillos; focos cálidos con sombras que cruzan columnas
y giran por una esquina. Las ventanas pueden ser emisivas, sin implicar que cada
una sea una luz real. La referencia pintada tiene luces; los albedos de trabajo
se generan con iluminación neutra para no duplicar los focos del runtime.

## Entrega de preproducción disponible

[Carpeta de assets](../../../apps/web-demo/assets-src/demos/city-cinematic/README.md):

- Referencia visual de ciudad nocturna y hoja del coche en ocho vistas, iterada.
- Dos texturas base generadas: ladrillo y hormigón; repetición/densidad pendientes
  de aprobación visual a la resolución final.
- Mini ciudad glTF: 248 nodos, 38 mallas compartidas, tres cámaras y dos focos.
- Coche glTF separado: 17 nodos, ocho mallas compartidas y dos focos.
- Generador offline reproducible, UVs y normales geométricas, manifiestos y guion.

Los glTF son un blockout con materiales aplicados, no arte final ni una demo
ejecutable. No se ha validado su aspecto en un visor 3D ni en navegador. No se han
ejecutado smokes ni iniciado servidores durante esta preproducción.

## Arquitectura pendiente

Los planos 2.5D de Adventure y sus máscaras de sombra están ligados a su proyección;
no asumir que producen sombras correctas desde una cámara aérea libre. Prototipar
sombras sobre geometría real con el adaptador R3F, manteniendo timeline y datos
independientes de Three. Comparar un plano lateral con sprites frente al mismo
blockout 3D; elegir después de verificar luz, encuadre y coherencia de estilo.

Dos focos móviles es el presupuesto inicial. Sombras `castShadow` del glTF van en
`extras`: glTF no normaliza esa propiedad, por lo que un cargador debe aplicarla.
Los dos focos sí usan `KHR_lights_punctual`; ajustar exposición, alcance y pitch al
renderer elegido. Sus intensidades glTF no equivalen a los valores del shader 2.5D.

## Tareas

- [01 — Assets y blockout](tasks/01-assets-and-blockout.md).
- [02 — Prueba de iluminación y sombras 3D](tasks/02-moving-lighting.md).
- [03 — Timeline y recorrido](tasks/03-timeline.md).
- [04 — Montaje, cámaras y reproductor](tasks/04-shots-and-player.md).
- [05 — Rendimiento, validación y guía](tasks/05-validation-and-performance.md).

Ver [guion y diseño técnico](shot-plan.md), [plan de movimiento y rig v2 del coche](vehicle-motion.md), [tracking](tracking.md) y [backlog](../../BACKLOG.md).
