# Task 20.10 — Puerta de la fase 20 (ambientación)

**Modelo**: opus | **Blocks**: — | **Blocked by**: 01–14 (hechas)

**Archivos permitidos**: `docs/phases/phase-20-ambience/**`, `docs/perf/README.md` (sección de la puerta). Sin cambios de código: lo que falle se abre como tarea nueva.

## 🎯 Objetivo

Comprobar de una vez, con el código de la fase entero, que la ambientación funciona, rinde y se ve como se pidió, y llevarlo al owner para su revisión.

## 📝 Instructions

1. **Nivel 2** ([validation-tiers](../../../workflow/validation-tiers.md)): typecheck, lint, tests de todos los paquetes y la batería entera de `e2e/`, de uno en uno, con un solo servidor en :3000 y sin otro agente lanzando smokes.
2. **Rendimiento**: `npm run bench:fps` en escritorio y móvil emulado (render por software). Compáralo con la tabla "después" de la 20.11 y anótalo en `docs/perf/README.md`.
3. **Capturas** de las seis escenas (habitación, pueblo, mina, backlog, máquinas, heap) con David delante y detrás de sus piezas de primer plano, con luz, en calidad `low` y `medium`.
4. **Revisión con el owner**: resumen con las capturas, los fps y el pulido acumulado (ver el tracking), y que el owner decida qué se pule antes de cerrar.

## ✅ Success Criteria

- [ ] Batería entera en verde, con su resultado literal.
- [ ] Bench anotado, sin empeorar respecto a la 20.11.
- [ ] Capturas de las seis escenas y visto bueno del owner.
