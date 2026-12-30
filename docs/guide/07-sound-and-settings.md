---
title: Sound and settings
summary: Music that follows the story, voices that set the pace, and one place for every option.
---

## Settings

Volumes, language, subtitles and anything you add, kept together and apart from the saved games:

```ts file=settings.ts
import { createGameSettings } from "@pointclick-engine/engine-core";
import { webLanguages, webStorage } from "@pointclick-engine/engine-renderer-r3f";

export const settings = createGameSettings(webStorage, {
  key: "my-game:settings",
  languages: [{ id: "en", label: "English" }, { id: "es", label: "Español", also: ["ca", "eu", "gl"] }],
  preferred: webLanguages,
  defaults: { textScale: 1 },
});
```

`useGameSettings(settings)` reads them in a component. And the panel is already made, with its labels in seven languages:

```tsx
import { SettingsPanel } from "@pointclick-engine/engine-ui";
import { settings } from "./settings";

export const Options = ({ onBack }: { onBack: () => void }) => <SettingsPanel settings={settings} subtitles onBack={onBack} />;
```

If your game uses two buttons, holding a finger or finding the right one is hard for some people. Add `buttons` to the panel, and pass what they choose to the gestures:

```tsx
import { useRef } from "react";
import { useGameSettings, useTouchMouseButtons } from "@pointclick-engine/engine-renderer-r3f";
import { settings } from "./settings";

export function Room() {
  const ref = useRef<HTMLDivElement>(null), { swapButtons, longPressMs } = useGameSettings(settings);
  useTouchMouseButtons(ref, { swap: swapButtons, longPressMs });
  return <div ref={ref} />;
}
```

With `swap`, one tap does what the right button did, and holding does what the left one did. The same goes for the mouse.

## Music

A room says what it plays, and conditions change it on the fly:

```ts
import { cond, type SceneMusicConfig } from "@pointclick-engine/engine-core";

export const music: SceneMusicConfig = {
  trackUrl: "/music/harbour.ogg",
  fadeMs: 800,
  variants: [{ when: cond.flag("storm"), trackUrl: "/music/storm.ogg" }],
};
```

Browsers keep quiet until the player touches something. The engine waits for that first touch and starts by itself; you do not need a "click to enable
sound" screen, and neither does the world.

## Voices

One file per line, named after its key:

```ts
import { createSpeechVoice, voiceFiles } from "@pointclick-engine/engine-renderer-r3f";
import { settings } from "./settings";

const RECORDED = new Set(["crate.look", "ferryman.hello"]);
export const voice = createSpeechVoice(settings.volumes, voiceFiles("/voices", { known: RECORDED }));
```

Pass it as `voice` to `GameViewport`. A recorded line lasts as long as its recording, and the rest as long as they take to read, so you can
record the game bit by bit. Or never. Nobody is counting.
