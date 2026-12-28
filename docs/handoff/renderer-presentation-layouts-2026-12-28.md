# Presentaciones reutilizables: siguiente fase

**Ampliación pedida por el usuario:** seis variantes temáticas para BASS y Queen.
Claude debe añadirlas al lab existente; instrucciones y nombres en
[la tarea de integración](monitor-lab-themed-layouts-2026-12-28.md).
El lab y el catálogo compartido ya existen: las notas de fase siguientes conservan
el contexto de la entrega inicial, anterior a esa implementación.

Revisión publicada:
https://queen-menus-review-20261227.dualacorn64.chatgpt.site/renderer-presentation-layouts/review.html

Petición del usuario del 28-12-2026: opciones para modo normal de BASS y Queen que
simulen un monitor antiguo, una habitación nocturna de los 80 y equivalentes pixel
art. Explorar después Three.js con curvatura y CRT. No alterar la fila móvil de Queen.

Se han creado cuatro fondos con imagegen, una galería interactiva sin juego y un
manifiesto de ventanas en `docs/design/renderer-presentation-layouts/`. Leer su
`README.md` antes de implementar. Los fondos se sitúan **debajo** de un viewport
opaco; no son máscaras frontales. Las coordenadas necesitan QA en el renderer.

No se ha cambiado el renderer, el motor ni las demos. Los monitores son propuestas
pendientes de evaluación; no extender automáticamente la aprobación previa de los
menús de Queen a estas opciones nuevas.

Orden propuesto cuando se aprueben: presentación 2D compartida, integración de BASS
y Queen sin remontar partidas, validación de tamaño/entrada/aspecto, carga diferida
del ambiente elegido. Mantener marco sencillo y experiencia nativa. El efecto CRT
es otra fase, con decisiones sobre composición DOM/WebGL y transformación inversa
del puntero. No reutilizar capturas JPEG por fotograma como textura de tiempo real.
