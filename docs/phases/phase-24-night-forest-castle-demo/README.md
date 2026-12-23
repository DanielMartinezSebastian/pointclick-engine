# Fase 24: bosque nocturno con castillo al fondo

**Estado:** planificada; arte y pipeline de capas hechos (tarea 02, 2026-12-22); faltan repetir F-049 y F-057. Integración (escena, luz, clima) bloqueada hasta cerrar Adventure.
**Pedido:** owner, 2026-12-22. **Planificación:** Claude.
**Objetivo:** escaparate del motor: una escena exterior tenebrosa, con muchas capas de parallax a distintas profundidades, donde al caminar de lado el castillo del fondo se va descubriendo entre los árboles.
**Ruta propuesta:** `/demos/night-forest` (inexistente). Demo independiente: no toca Adventure.
**Estimación:** desglosar al activar cada tarea; dividir lo que pase de 2–4 horas.

## Orden y alcance

Adventure se cierra primero (como en las fases 22 y 23). El **arte** puede prepararse ya sin tocar el
runtime ni el trabajo de editor/iluminación: es solo cola de imágenes y scripts offline de `assets-src/`.
Es **una escena**, un camino y un recorrido corto de izquierda a derecha, no un bosque abierto. Un
personaje (David, con su linterna/farol), sin diálogos largos: lo que luce es la imagen.

## Dirección

Cuento gótico abandonado, de noche. Verdes y marrones apagados, piedra gris azulada, índigo y verde petróleo;
solo dos acentos: **ámbar** (ventanas del castillo, faroles) y **verde pálido** (fuegos fatuos). Siluetas
fuertes, árboles retorcidos. El arte se pinta **neutro y bien iluminado**; la noche, la niebla, las luces,
las sombras y el brillo los pone el motor (ver [art-plan](art-plan.md)). Así la linterna de David *descubre*
el bosque en vez de iluminar un dibujo ya oscuro.

## Las capas (de lejos a cerca)

Once planos y una hoja de objetos. `depth` negativo se mueve menos que el suelo de juego; positivo, más.
Detalle de cada uno (tamaños, qué genera Codex, qué deriva el código) en [art-plan](art-plan.md); su uso en
el motor en [scene-plan](scene-plan.md).

| # | Capa | depth | Grupo | Papel |
|---|------|-------|-------|-------|
| 1 | cielo + luna | -0.93 | far | casi quieto |
| 2 | castillo y cordillera | -0.85 | far | **el objetivo**; ventanas ámbar |
| 3 | pinos lejanos | -0.70 | far | corredor abierto hacia el castillo |
| 4 | suelo lejano + camino que sube | -0.60 | far | con mapa de profundidad |
| 5 | árboles medios A | -0.50 | mid | tapan el castillo al empezar |
| 6 | árboles medios B | -0.30 | mid | troncos, raíces |
| 7 | suelo medio + bifurcación | -0.30 | mid | con mapa de profundidad |
| 8 | **suelo jugable** | 0 | — | camino de David |
| 9 | troncos cercanos | +0.25 | — | David pasa por detrás (`baseZ`) |
| 10 | helechos y ramas | +0.60 | — | sin luz propia |
| 11 | manchas desenfocadas | +0.90 | — | marco casi negro, fuera de foco |

## Efectos del motor que luce

Luces con carácter (llama, bombilla) y por grupo; sombras de planos (`castShadow`) y de sprites; linterna del
jugador con rebote cálido, halo y lens flare; niebla por grupo (ADR-0016) **más** bruma, haces de luna,
relámpagos y precipitación de pantalla (ADR-0023); partículas de luciérnagas con luz real; foco por capas,
viñeta, grano y aberración; mapas de profundidad por píxel en los suelos; capas con `receivesLight: false`.

## Tareas

- [01 — Generar el arte](tasks/01-art-generation.md).
- [02 — Pipeline de capas](tasks/02-layer-pipeline.md).
- [03 — Composición de la escena](tasks/03-scene-composition.md).
- [04 — Luz, niebla y clima](tasks/04-lighting-weather.md).
- [05 — Rendimiento y validación](tasks/05-validation.md).

Ver [art-plan](art-plan.md), [scene-plan](scene-plan.md), [tracking](tracking.md) y el [backlog](../../BACKLOG.md).

## Éxito

Al andar de lado se aprecian al menos seis velocidades de parallax distintas y el castillo pasa de oculto a
visible entre los troncos. La escena se lee con la luz apagada (silueta) y *cambia de carácter* al encender
linterna y faroles. En calidad `low` sigue siendo reconocible. Sin sombras, glow ni niebla pintados en el arte.
Verificación visual y smokes se hacen al activar la fase, no durante la integración de Adventure.
