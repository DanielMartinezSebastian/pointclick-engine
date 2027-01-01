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

## Modelos y cámara en el contenido

Lo normal es hacerlo en el editor («Nueva sala 3D», [guía](08-scene-editor.md)). Escrito es esto ([ADR-0029](../decisions/0029-volume-as-content.md)):

```ts
background: "",
models: [
  { id: "chair", src: "/models/chair.glb", position: [2, 0, 1], rotation: [0, 30, 0], scale: 1.2, size: [0.8, 1, 0.8], solid: [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]] },
  { id: "deck", shape: "box", position: [4, 0, 0], size: [3, 1.2, 2], climb: true },
  { id: "way-up", shape: "stairs", position: [4, 0, 2], size: [1.4, 1.2, 2], climb: true },
],
camera: { view: { position: [0, 5, 12], target: [0, 1, 0], fov: 40, follow: { x: 2.5, z: 1 } } },
```

- `position` es el centro del pie. `solid: true` cierra lo que ocupa; con una lista, ese contorno, medido como vino el modelo. `climb`: se anda por encima; una rampa y una escalera suben hacia el fondo.
- `size` es lo que mide antes de `scale`. De un GLB, apúntalo: las comprobaciones lo usan sin abrir el archivo.
- Las luces de `lighting` iluminan los modelos. Solo una da sombras: un foco si lo hay y, si no, la más fuerte.
- El visor abre GLB, también con Meshopt. Draco y KTX2, no: el editor los convierte al traerlos.

## Una escena con volumen, con código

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
