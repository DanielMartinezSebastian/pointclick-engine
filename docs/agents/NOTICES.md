# Avisos entre agentes

Cambios que mueven archivos o afectan a quien trabaje en paralelo. Lo último, arriba. Si vas a tocar algo de aquí, léelo antes.

## 30-12-2026 — El motor de pixelado del taller está en `packages/engine-studio`

Paso 1 de [in-game-asset-studio.md](../handoff/in-game-asset-studio.md). No cambia nada de lo que hace el taller.

| Antes, en `apps/web-demo/app/lab/pixel-character/` | Ahora |
|---|---|
| `pixels.ts`, `sheet.ts`, `settings.ts`, `materials.ts`, `studio.ts`, `loadModel.ts`, `picture.ts`, `openPicture.ts`, `spriteSheet.ts`, `kit.ts`, `compose.ts` | `packages/engine-studio/src/pixel/`, con el mismo nombre |
| `pixels.test.ts`, `picture.test.ts`, `spriteSheet.test.ts` | `packages/engine-studio/src/pixel/__tests__/` |
| `import { … } from "./settings"` | `import { … } from "@pointclick-engine/engine-studio/pixel"` |
| `import("./studio")` | `import("@pointclick-engine/engine-studio/pixel/studio")` |

Se quedan en el taller los componentes de React, `useStage.ts`, `sets.ts`, `samples.ts`, `sceneKit.ts` y `view.ts`.

**Qué tienes que hacer**

- `npm install`, una vez: hay un paquete nuevo y su enlace en `node_modules`.
- Tras tocar `packages/engine-studio`, `npm run build:packages`, como con los demás: el taller usa su `dist`.
- Si tenías cambios sin confirmar en esos archivos, aplícalos sobre los nuevos (`git mv` conserva la historia).
