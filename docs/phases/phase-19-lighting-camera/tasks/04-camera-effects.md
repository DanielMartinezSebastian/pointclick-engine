# Task 19.04 — Efectos de cámara

**Modelo**: sonnet | **Blocks**: 06 | **Blocked by**: 01

**Archivos permitidos**: `packages/engine-renderer-r3f/**` (incluido `package.json`: dependencias nuevas aprobadas por el owner), `packages/engine-core/src/**` (acción de foco), lockfile raíz, tests.

## 🎯 Objetivo

Viñeta, grano, aberración cromática y desenfoque por capas, declarados en `camera.effects` (19.01).

## 📝 Instructions

1. Consulta la documentación actual de `@react-three/postprocessing` y `postprocessing` (Context7) antes de escribir código. Añádelas como `peerDependencies` del renderer y como dependencias de la demo; comprueba que la versión es compatible con three 0.184 y R3F 9.
2. `EffectComposer` solo si la escena declara algún efecto: sin efectos, ningún pase extra.
3. Viñeta, grano (`Noise`) y aberración cromática mapeados desde `camera.effects`.
4. Desenfoque por capas (`focus.mode: "layers"`): radio propio para el fondo, los `overlays` de primer plano y los sprites. Hazlo en el material de cada capa (desenfoque en el shader o textura con mipmaps), no con `DepthOfField`, que con un fondo plano desenfoca todo por igual.
5. Cambio de foco animado: acción declarativa nueva `act.focus({ background?, foreground?, sprites?, ms })` en el core, que interpola los radios. Añádela al validador y a la documentación de acciones.
6. Niveles de calidad: en `low`, sin grano ni aberración, y desenfoque a media resolución.

## ✅ Success Criteria

- [ ] Gate técnico y smoke verdes; sin `camera.effects`, el mismo número de pases que hoy.
- [ ] Capturas con cada efecto y con el foco cambiando del fondo a David.

## On Complete

Informa a opus (`pointclick`). Sin commit.
