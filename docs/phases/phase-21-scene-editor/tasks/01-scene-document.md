# Task 21.01 — Documento de escena (modelo puro)

**Modelo**: sonnet | **Blocks**: 02, 03 | **Blocked by**: —

**Archivos permitidos**: `apps/web-demo/editor-model/**` (nuevo) y sus tests.

## 🎯 Objetivo

Un `SceneDoc` puro (sin React ni Three) con la parte colocable de `GameSceneConfig`: lo que ADR-0018 manda al JSON de escena. Base de todo el editor.

Contexto: [README de la fase](../README.md) y [ADR-0018](../../../decisions/0018-scene-editor.md).

## 📝 Instructions

1. Tipo `SceneDoc` con todas las entidades colocables (ver «Qué se edita» del README de la fase), cada una con `id` estable y `kind`.
2. `docFromScene(config)` y `applyDoc(config, doc)`: ida y vuelta sin pérdidas; la lógica (`when`, `actions`, `onEnter`, diálogos) siempre sale de `config`, como `withContent` en `adventure-content/lighting-rig.ts`.
3. `entities(doc)`: lista plana para la jerarquía (tipo, id, nombre, padre, posición en mundo si la tiene).
4. Tests: ida y vuelta de las seis escenas de `adventureScenes`; un `when` cambiado en el doc no llega a la escena.

## ✅ Success Criteria

- [ ] Tests verdes; `applyDoc(s, docFromScene(s))` es igual a `s` en las seis escenas.
- [ ] Tipos, lint y tests verdes (`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`).

## On Complete

Informe a opus con los resultados literales. Sin commit.
