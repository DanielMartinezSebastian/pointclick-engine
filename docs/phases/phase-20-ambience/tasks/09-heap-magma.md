# Task 20.09 — El heap vivo en `/adventure`

**Modelo**: sonnet, revisado por opus con capturas | **Blocks**: 10 | **Blocked by**: 05, 08 (hechas); arte aprobado en edc66ed

**Archivos permitidos**: `packages/engine-core/src/**`, `packages/engine-renderer-r3f/src/**` y sus tests (solo si hace falta, ver paso 2), `apps/web-demo/adventure-content/**`, `e2e/smoke-adventure.mjs`, docs del contrato y `authoring/01`. No toques `app/lab/**` de Codex ni `next.config.ts`.

## 🎯 Objetivo

Lo que pidió el owner con su captura (`.ovis/paste-20261214-214732-1f1a95bd.png`): en el heap, la vista del río de magma deja de ser parte del fondo. Se ve por la abertura de la cueva, se desplaza con la cámara, el magma fluye, las letras hexadecimales corren por el cauce y su luz llega a David.

## Arte aprobado (`public/assets/adventure/background/`)

| Archivo | Qué es |
|---|---|
| `bg-heap.jpg`, `bg-heap-dark.jpg`, `bg-heap-emissive.jpg` | El fondo completo de siempre y sus capas de luz |
| `bg-heap-plate.png` (+ `-dark`, `-emissive`) | La cueva cercana con la **abertura transparente** (misma alfa en las tres) |
| `bg-heap-vista.jpg`, `bg-heap-vista-emissive.jpg` | La vista del río, sola, sin dígitos, y su máscara de lo que brilla |

## 📝 Instructions

1. **Composición**: la vista va detrás, como plano vivo con `depth` < 0, y se ve por la abertura de la cueva. Elige la forma más limpia con lo que ya tiene el motor. Por ejemplo, la vista como plano trasero con `mask` = la abertura. Si la abertura como polígono queda tosca, la recomendación es que `ScenePlane.mask` admita también **una imagen con alfa** (aquí, el alfa de `bg-heap-plate.png`). Es aditivo y lo prevé el ADR-0015 (punto 5). Justifica la elección. Los overlays de estado del heap (goteo y cubo, ADR-0013) deben seguir alineados con la cueva.
2. **Río**: traza la polilínea del cauce **sobre `bg-heap-vista.jpg`**, no sobre el fondo antiguo. Puedes usar `/lab/mask-editor` (de Codex) o derivarla de `bg-heap-vista-emissive.jpg`. Los dígitos que corren por él deben leerse a 1280×720.
3. **Vida**: `flow` por el cauce, `glyphs` hexadecimales y `emit` con 3–5 luces naranjas (perfil `flame` si queda bien; ten en cuenta el límite conocido: con movimiento reducido el perfil sigue moviéndose).
4. **Luz de la escena**: `lighting` con ambiente bajo, las capas `dark`/`emissive`, el chorro de `malloc()` como `flame` y la lámpara flotante como `bulb`. David debe ir más claro y más cálido cerca del magma que lejos.
5. **Cámara**: `camera.follow` moderado, para que se note el parallax de la vista dentro de la abertura sin que se vean los bordes.
6. Comprueba que la escala de David (`depthScale`), la escalera de salida, la fuga y el cubo siguen funcionando, y el cursor de lupa sobre la fuga.

## ✅ Success Criteria

- [ ] Gate técnico y todos los smokes verdes, uno a uno; smoke-adventure sigue completo (con C-003, que Codex ya ha entregado y opus está revisando).
- [ ] Capturas: el heap en dos posiciones de cámara, dos instantes del río, David cerca y lejos del magma, y el cubo puesto.

## On Complete

Informe a opus (`pointclick`). Sin commit.
