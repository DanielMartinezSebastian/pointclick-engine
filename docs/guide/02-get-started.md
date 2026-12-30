---
title: Get started
summary: From an empty folder to a door that opens, in five minutes.
---

## From the repository, today

```bash
git clone https://github.com/DanielMartinezSebastian/pointclick-engine
cd pointclick-engine
npm ci
npm run dev
```

Open `http://localhost:3000`. You need Node 20.19 or newer. On Windows, if PowerShell refuses to run `npm`, `npm.cmd` is the same thing with fewer opinions.

The starter game lives in `packages/create-pointclick-game/template`: two rooms, a key, a locked door, an inventory, menus, automatic saves, and a test
that plays the whole thing without opening a browser. `npm run smoke:create` builds a copy of it with the packages of the repository.

Next to it, in `template-mist-post`, there is a whole short adventure to take apart: three rooms, two people to talk to, items to join and an ending, in two languages.

![Mist Post: the courtyard, the workshop, the terrace and the game on a phone](../../apps/web-demo/public/assets/site/docs/mist-post.webp)

## From npm, soon

> **Not published yet.** Version 0.9 is ready but not on npm. When it is, this is all there will be to it.

```bash
npm create pointclick-game my-adventure
cd my-adventure
npm install
npm run dev
```

For the whole adventure instead of the small one, `npm create pointclick-game my-adventure -- --template mist-post`.

## By hand, in a React app

```tsx
import { useEffect, useState } from "react";
import { createGameRuntime, type GameContent, type GameRuntime } from "@pointclick-engine/engine-core";
import { GameViewport } from "@pointclick-engine/engine-renderer-r3f";

export function Game({ content }: { content: GameContent }) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  useEffect(() => {
    const created = createGameRuntime(content);
    setRuntime(created);
    return () => created.dispose();
  }, [content]);
  return runtime && <GameViewport runtime={runtime} initialSceneId="hall" accessible />;
}
```

Three things to know, so you do not find out at two in the morning:

- **Create the runtime inside an effect** and dispose of it. React's strict mode mounts everything twice, just to see if you were paying attention.
- **`GameViewport` fills the window.** To put it in a box, use `layout="container"` and give the box a height.
- **It needs a browser.** In Next.js, load it from a client component.

No art yet? Leave out `character` and you get a stand-in who asks no questions.
