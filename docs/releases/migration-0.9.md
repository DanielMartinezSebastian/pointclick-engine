# Pasar a la 0.9

## Las importaciones

La raíz de cada paquete trae lo que hace falta para escribir un juego. Lo demás está en `/advanced`, con el mismo nombre
([ADR-0027](../decisions/0027-public-and-advanced-api.md)). TypeScript señala cada importación que falta: basta con cambiarle la ruta.

```ts
// Antes
import { act, npcToHotspot, type GameScene } from "@pointclick-engine/engine-core";
// Ahora: los tipos, siempre de la raíz
import { act, type GameScene } from "@pointclick-engine/engine-core";
import { npcToHotspot } from "@pointclick-engine/engine-core/advanced";
```

| Antes | Ahora |
|---|---|
| `engine-core/state`, `/types`, `/ports`, `/commands`, `/events` | La raíz, o `/advanced` |
| `engine-renderer-r3f/adapters`, `/components` | La raíz, o `/advanced` |
| `engine-core/testing`, `engine-renderer-r3f/physics`, `/stores`, `/tools` | Igual |
| `DavidSprite`, `DAVE_SPRITES`, `GAME_CHARACTERS`… | `CharacterSprite` con tu `CharacterDefinition`, o `PLACEHOLDER_CHARACTER` |

Si algo no está en ninguna de las dos, era interno. Si lo necesitas, abre un issue contando para qué.

`/advanced` puede cambiar en cualquier versión menor: fija la versión exacta del motor si lo usas.
