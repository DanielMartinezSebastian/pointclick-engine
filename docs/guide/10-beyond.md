---
title: Beyond the usual
summary: Rooms with volume, your own services, and bringing back a game from 1994.
---

## Rooms in 3D

A room does not need a painted background. Give the viewport a `camera` of your own, turn on `shadows` and put your scenery inside it as children.
Floors can have height: a platform, a ramp, stairs, a bridge you can also walk under. The player can be a model. [There is a pier](/lab/stage-3d).

Physics, for barrels that fall and get pushed, is a separate entry, so whoever does not need it does not download it:

```tsx
import { GameViewport, type GameViewportProps } from "@pointclick-engine/engine-renderer-r3f";
import { rapierPhysics } from "@pointclick-engine/engine-renderer-r3f/physics";

export const Room = (props: GameViewportProps) => <GameViewport {...props} physics={rapierPhysics} />;
```

## Talking to the rest of the page

Commands go in, events come out:

```ts
import { createGameRuntime, type GameContent } from "@pointclick-engine/engine-core";

export function embed(content: GameContent) {
  const runtime = createGameRuntime(content);
  runtime.on("scene:changed", ({ sceneId }) => console.log("now in", sceneId));
  runtime.registerHandler("shop.open", (args) => console.log("the story wants the shop open", args));
  runtime.executeCommand({ type: "scene:set", sceneId: "harbour" });
  return runtime;
}
```

`act.call("shop.open", { discount: true })` reaches that handler from any script, and waits for it if it returns a promise.

## Bringing back a classic

*Beneath a Steel Sky* and *Flight of the Amazon Queen* run on this engine with their own scripts, voices and pointers. What it took:

1. **Read the original**, do not guess it. An open source interpreter is the best manual there is.
2. **Turn its data into content**: rooms, walk grids, masks, sequences. With a script that you can run again, because you will.
3. **Keep the odd logic on your side** and reach it with `act.call`. The engine does not need to know what a `fnTurnTo` is.
4. **Play it to the end** in a test, and then with your own hands. Those are different games.
