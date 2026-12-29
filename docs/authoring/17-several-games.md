# 17. Varios juegos en una página

Funcionando en `/lab/several-games`. Con un solo juego no hay que hacer nada de esto.

```tsx
const cellar = createGameRuntime({ isolated: true, scenes: [...] });
const attic = createGameRuntime({ isolated: true, scenes: [...] });

<GameViewport runtime={cellar} initialSceneId="cellar" layout="container" />
<GameViewport runtime={attic} initialSceneId="attic" layout="container" />
```

Cada uno tiene su escena, marcas, inventario, conversaciones, guiones, pausa y textos, aunque usen los mismos nombres. El teclado y el mando van al
último que se ha tocado.

## Fuera del visor

Lo que va dentro (`overlay`, `children`, un bocadillo propio) ya sabe de qué juego es. Para lo de fuera:

```tsx
<GameProvider runtime={cellar}>
  <GameViewport runtime={cellar} … />
  <Inventory />   {/* useInventoryStateStore() lee el de cellar */}
</GameProvider>
```

- También hace falta por encima de quien usa `useGameViewportController`; si falta, el hook lo dice.
- En código suelto: `cellar.inside(() => getWorldState().flags)`. Y **tras un `await` tuyo**, otra vez: en medio puede haber corrido otro juego.
- Un almacén concreto, sin entrar: `useWorldStateStore.in(cellar.scope).getState()`.

## Textos

`cellar.inside(() => registerDictionary("es", textos))` los registra solo para él. Lo que no esté ahí se busca en los comunes. El idioma elegido es de
toda la página.

## Al quitarlo

`runtime.dispose()`, como siempre. Su estado se va con él.
