# 16. Varios personajes jugables y jugar sin ratón

Las dos cosas, en marcha: `/lab/stage-3d`.

## Varios personajes jugables

```ts
createGameRuntime({
  players: [
    { id: "ana" },                                                          // se empieza con el primero, en la escena inicial
    { id: "bob", sceneId: "cellar", position: [3, 1.15, 3], items: ["rope"] }, // la primera vez que se le maneja
  ],
  scenes: [/* cellar: { npcs: [{ id: "bob", characterId: "bob", … }] } */],
});
// En un guion:
act.playAs("bob");
```

- Cada uno conserva su escena, su sitio y su inventario. Las marcas son de todos.
- Su aspecto es `characters[id]` del visor.
- Para que se vea al que no se maneja, pon en las escenas un NPC con su mismo `id`: aparece donde se le dejó, y desaparece mientras se le
  maneja. Si un guion lo mueve entretanto, se le coge donde esté.
- Entre escenas, un fundido: `act.cover("fade")`, `act.playAs("bob")`, `act.uncover()`. Desde un botón: `player:switch`.
- La marca `player.active` (`ACTIVE_PLAYER_FLAG`) dice quién es, para las condiciones; `player:switched`, cuándo cambia. Se guarda con la partida.

## Al salir de una escena

`onLeave` son ramas, como `onEnter`: apagar una luz, devolver algo a su sitio. Corre a la vez que se entra en la nueva, así que no es sitio
para hablar ni andar, y no corre al cargar una partida.

## Jugar sin ratón

```tsx
<GameViewport accessible revealHotspots={enseñar} … />
```

- `accessible`: cada cosa que se puede tocar tiene un botón de verdad encima. Se recorren con Tab, se pulsan con Intro (el menú de verbos
  sigue con las flechas), y un lector de pantalla lee su nombre (`label` del hotspot) y lo que se dice. Solo se ve el que tiene el foco.
- `revealHotspots`: los nombres de todo lo que se puede tocar, para la clásica tecla de «qué hay aquí».
- El ratón y el dedo siguen igual: los botones no los interceptan.
- `textScale`: letra mayor (1.5, 2…) en el bocadillo, los verbos, las respuestas y los nombres. Un bocadillo propio la lee con `useTextScale`.
- El `label` lo lee una persona: que sea un nombre («Palanca»), no la descripción.

## Con mando

```tsx
useGamepad({ onReveal: setEnseñar }); // una vez, en la página del juego; el visor, con `accessible`
```

| | En el juego | En un menú |
|---|---|---|
| Palanca | Andar | Moverse |
| Cruceta | Ir a lo que hay en esa dirección, también al inventario | Moverse; a los lados, cambia un volumen |
| A | Usarlo, o pasar la frase | Elegir |
| B | Pasar la frase | Volver |
| Y | `onReveal`: enseñar qué se puede tocar | |
| Start | Escape: que esa tecla abra tu menú | Volver |

- Vale para los menús de `engine-ui` y para cualquiera propio con `role="dialog"` y `aria-modal`, que se mueva con las flechas.
- Hace falta un mando con el reparto estándar del navegador (los de Xbox y PlayStation lo tienen). El navegador no lo enseña hasta que se
  pulsa un botón, y un botón del mando no basta para que deje sonar el audio: ahí hace falta un clic o una tecla.
