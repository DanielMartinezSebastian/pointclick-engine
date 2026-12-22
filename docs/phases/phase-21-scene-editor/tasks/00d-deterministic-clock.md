# Task 21.00d — Reloj determinista para pruebas y capturas

**Modelo**: sonnet | **Blocks**: 20 | **Blocked by**: —

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**`, `e2e/**`.

## 🎯 Objetivo

Paso de tiempo fijo, semillas y cámara sin inercia con `?clock=fixed`: capturas repetibles y lógica (salidas, llegadas) independiente del fps (revisión, punto 6).

Contexto: [revisión del motor](../../../reviews/2026-12-22-engine-review.md) y [README de la fase](../README.md).

## 📝 Instructions

1. Reloj inyectable en el runtime y el renderer (vivo, perfiles, partículas, cámara).
2. `?clock=fixed&step=16` en la demo; los smokes lo usan.
3. Comprobar que `smoke-adventure` deja de fallar por tiempos con render por software.

## ✅ Success Criteria

- [ ] Dos capturas seguidas idénticas píxel a píxel; `smoke-adventure` estable 3 veces seguidas.
- [ ] Tipos, lint y tests verdes.

## On Complete

Informe a opus con los resultados literales.
