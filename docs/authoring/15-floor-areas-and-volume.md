# 15. Zonas del suelo y escenas con volumen

Ejemplo completo y jugable: `/lab/stage-3d` (`lab-content/stage-3d/scene.ts` y `app/lab/stage-3d/`). Porqués en
[ADR-0024](../decisions/0024-swappable-physics.md) y [ADR-0025](../decisions/0025-floor-areas-and-volume.md).

## Zonas del suelo

Valen en cualquier escena, también con fondo pintado.

```ts
ground: {
  minX: -9, maxX: 9, minZ: -6, maxZ: 6, y: 0,
  areas: [
    // Cerrada mientras se cumpla: las rutas la rodean.
    { id: "gate", outline: [[-4, -5], [-3, -5], [-3, 5], [-4, 5]], blocked: true, when: { not: { flag: "gate.open" } } },
    // Una trampa: guion al entrar andando.
    { id: "trap", outline: [/* … */], onEnter: [{ when: { not: { flag: "sprung" } }, do: [act.setFlag("sprung"), act.say("ay")] }] },
    // Una tarima y la escalera que sube a ella.
    { id: "dock", outline: [/* … */], height: 1.6 },
    { id: "stairs", outline: [/* … */], height: { from: [0, 3], to: [0, 0], heights: [0, 1.6] } },
    // Una pasarela: por debajo se sigue pasando. Se sube por donde su borde queda a la altura de algo (aquí, la tarima).
    { id: "catwalk", outline: [/* … */], height: 1.6, bridge: true },
    { id: "plank", outline: [/* … */], on: "catwalk", onEnter: [/* cruje, solo para quien va por arriba */] },
  ],
}
```

- `height` va sobre `ground.y`; si dos zonas se solapan, manda la última. Un desnivel de más de 0,6 frena: ni se sube ni se cae.
- `bridge` necesita `height`, y puede ser una cuesta. En un punto con dos pisos, el destino de `act.walkTo` se distingue por su `y`; el de un clic, por
  dónde se pulsa.
- `onEnter` corta lo que se estuviera haciendo. No salta al aparecer dentro ni mientras un guion bloquea la entrada.
- Eventos: `ground:areaEntered` y `ground:areaLeft`. En depuración se ven: azul, a otra altura; rojo, cerrada; amarillo, con guion.

## Una escena con volumen

```tsx
import { GameViewport, modelCharacter } from "@pointclick-engine/engine-renderer-r3f";

const HERO = modelCharacter("hero", ({ moving, facing, speaking, action, scale }) => <group>{/* un GLTF o mallas */}</group>);

<GameViewport runtime={runtime} initialSceneId="dock" character={HERO} shadows
  camera={<PerspectiveCamera makeDefault position={[0, 7, 12]} rotation={[-0.45, 0, 0]} />}>
  <MyScenery />
</GameViewport>
```

| Pieza | Para qué |
|---|---|
| `background: ""` | Sin fondo pintado |
| `camera` | Tu cámara en lugar de la fija. Quieta, o que siga a alguien con `useFrame` |
| `children` | El decorado: mallas, luces, GLTF |
| `modelCharacter` | Personaje de mallas: origen entre los pies, mirando a +z. Sirve para el jugador y para los NPC. Los sprites siguen valiendo |
| `shadows` | Sombras de three entre mallas |
| `ground.walkSpeed: [4.5, 4.5]` | Misma velocidad en x y en z; la de serie compensa la cámara inclinada |
| `physics={rapierPhysics}` | Solo si algo cae, rueda o se empuja. Instala `@react-three/rapier` |

- Los pies quedan 0,2 por encima de `ground.y`. Con `y: -0.2`, tu decorado cuenta desde 0. La `y` de un punto de guion es la del
  centro del cuerpo: pies + 0,95.
- Una puerta sólida: `const { Solid } = usePhysics()` y `<Solid position={…} boxes={[{ halfSize: [1, 1, 0.1] }]} />`. Vale con las dos físicas.
