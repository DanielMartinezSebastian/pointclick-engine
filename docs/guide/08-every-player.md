---
title: For every player
summary: Mouse, thumbs, keyboard, gamepad and screen readers, mostly for free.
---

## Phones and tablets

A finger is not a pointer, and the engine knows:

- Tapping **near** something small is tapping it.
- With `useTouchMouseButtons`, holding is the right button. It forgives a shaky thumb, and the phone buzzes when it counts.
- Doors work with an on-screen stick, even held at a funny angle.

Hold the phone upright and `usePixelStage` moves the camera with the player instead of showing a postage stamp.
In a cutscene, take it to what matters with [`act.lookAt`](04-puzzles.md#show-what-matters).

For the buttons and the stick there is `PhoneControls`, of `engine-ui`. It puts them where the thumbs already are, and dresses them like your menus:

```tsx
import { clickScene, moveStick, TOUCH_SCREEN, useMediaQuery } from "@pointclick-engine/engine-renderer-r3f";
import { GameButton, PhoneControls } from "@pointclick-engine/engine-ui";

export function Thumbs({ onMenu, onNames }: { onMenu: () => void; onNames: () => void }) {
  if (!useMediaQuery(TOUCH_SCREEN)) return null;
  return (
    <PhoneControls label="Controls" stick={{ label: "Walk", onMove: moveStick, onTap: clickScene }}>
      <GameButton icon="names" label="What can be touched" onClick={onNames} />
      <GameButton icon="menu" label="Menu" onClick={onMenu} />
    </PhoneControls>
  );
}
```

The stick needs no wiring: the player follows it. Tapping it without moving it taps whatever is behind.

## Mouse

`usePointedHotspot` says what the mouse is over. Name it next to the pointer, and give the pointer another drawing while it lasts:

```tsx
import { useRef } from "react";
import { usePointedHotspot } from "@pointclick-engine/engine-renderer-r3f";
import { GameCursor, PointerLabel } from "@pointclick-engine/engine-ui";

export function Pointer({ nameOf }: { nameOf: (label: string) => string }) {
  const page = useRef<HTMLElement>(document.body), pointed = usePointedHotspot(page);
  return (
    <>
      <PointerLabel>{pointed && nameOf(pointed.label)}</PointerLabel>
      <GameCursor className="arrow" state={pointed ? pointed.cursor ?? "use" : undefined} />
    </>
  );
}
```

`cursor` is a note of yours in the hotspot, like `cursor: "exit"`: the pointer gets it as `data-state`, and your style sheet picks the drawing. Hide the system's pointer with `cursor: none` under `@media (pointer: fine)`. With a finger, none of this shows up.

## Keyboard and screen reader

```tsx
import { GameViewport, type GameViewportProps } from "@pointclick-engine/engine-renderer-r3f";

export const Room = (props: GameViewportProps) => <GameViewport {...props} accessible revealHotspots={false} textScale={1.5} />;
```

| Prop | What it does |
|---|---|
| `accessible` | Puts a real button over everything that can be touched. Tab goes through them, Enter uses them, and a screen reader says their name and every line. The exits and what is carried are there too |
| `revealHotspots` | Shows the name of everything, for the classic "what is in this room" key |
| `textScale` | Bigger letters everywhere at once |

It changes nothing for the mouse. Turn it on: it costs one word.

## Gamepad

```tsx
import { useGamepad } from "@pointclick-engine/engine-renderer-r3f";

export function Pad({ onReveal }: { onReveal: (on: boolean) => void }) {
  useGamepad({ onReveal });
  return null;
}
```

The stick walks, the cross jumps between the things in the room, A uses them. It also moves around the menus of `engine-ui`, and around yours if they are
a `role="dialog"`.

## Closed until further notice

A door with `walkInto` opens by walking into it. A piece of floor can be closed until something happens, and nobody gets through, whatever they use:

```ts
import { cond, sceneAuthoring, type GameSceneGround } from "@pointclick-engine/engine-core";

const at = sceneAuthoring(), floor = at.groundWalk([[60, 780], [1860, 780], [1860, 1040], [60, 1040]]);
const vault = at.walkArea([[1400, 780], [1860, 780], [1860, 1040], [1400, 1040]]);

export const ground: GameSceneGround = {
  ...floor,
  areas: [{ id: "vault", outline: vault.outline, blocked: true, when: cond.not(cond.flag("vault.open")) }],
};
```
