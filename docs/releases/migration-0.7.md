# Pasar a la 0.7

Lo que hay que tocar en un juego hecho con una versión anterior. Si solo usas `GameViewport` con escenas, hotspots, NPCs e
inventario, **nada**, salvo que ya puedes desinstalar `@react-three/rapier`.

## Rapier ahora se pide

| Si tu juego… | Haz |
|---|---|
| No nombra `@react-three/rapier` | Nada. Desinstálalo: `npm uninstall @react-three/rapier` |
| Pone `<RigidBody>` o colisionadores dentro del visor | Pasa la física: `physics={rapierPhysics}` |
| Solo quería una puerta o una caja sólida | Cámbialo por `usePhysics().Solid`, que vale con las dos, y desinstala Rapier |
| Usa `SceneCollisionSphere` o la propiedad `collisionSphere` | Importa el componente de `/physics` y ponlo como hijo del visor, con `physics={rapierPhysics}` |

Señal de que te falta pasar la física: `react-three-rapier: useRapier must be used within <Physics />!` al abrir la escena.

```tsx
// Antes
<GameViewport runtime={runtime}><RigidBody>…</RigidBody></GameViewport>

// Ahora, con Rapier
import { rapierPhysics } from "@pointclick-engine/engine-renderer-r3f/physics";
<GameViewport runtime={runtime} physics={rapierPhysics}><RigidBody>…</RigidBody></GameViewport>

// O sin él, si solo había que cerrar el paso
import { usePhysics } from "@pointclick-engine/engine-renderer-r3f";
function Door() {
  const { Solid } = usePhysics();
  return <Solid position={[0, 0, 5]} boxes={DOOR} />; // const DOOR = [{ halfSize: [1, 2, 0.1] }], fuera del componente
}
```

Quien monte piezas sueltas del renderer (`SceneWalls`, `NpcSprite`…) sin `GameViewportView` tiene que envolverlas en
`<PhysicsContext.Provider value={planarPhysics}><planarPhysics.World>…`.

## Detalles que cambian sin tocar nada

- **Un clic sobre algo macizo** lleva a su pie; antes, el personaje empujaba contra ello hasta rendirse.
- `hotspot:noAction` puede traer `reason: "fallback"`: solo si declaras verbos con `fallback`.
- `Verb` es ahora cualquier texto. Un `Record<Verb, …>` propio con solo tres claves sigue valiendo si lo escribes `Record<BuiltInVerb, …>`.

- **Una frase sin regla** (`rules`) se busca ahora en el diccionario de idiomas antes de enseñar su clave: los textos pueden ir todos ahí.

## Sin cambios

Las partidas guardadas, los guiones, los diálogos y las escenas son compatibles. Para las demás novedades, el
[registro de cambios](../../packages/engine-renderer-r3f/CHANGELOG.md) y la [preparación de la 0.7.0](0.7.0.md).
