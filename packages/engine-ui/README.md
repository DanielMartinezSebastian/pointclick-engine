# @pointclick-engine/engine-ui

Menus for a game made with the [Point & Click Game Engine](https://www.npmjs.com/package/@pointclick-engine/engine-core): layers with
keyboard and focus, save slots, settings, questions, old-screen effects and the game's own pointer. They know nothing about your game:
texts come in props and the look, in CSS variables.

```tsx
import "@pointclick-engine/engine-ui/styles.css";
import { MenuButton, MenuLayer, MenuPanel, menuStyles } from "@pointclick-engine/engine-ui";

<main className="pce-theme">
  <MenuLayer label="Pause" active onBack={resume}>
    <MenuPanel title="Pause">
      <div className={menuStyles.stack}>
        <MenuButton primary onClick={resume}>Resume</MenuButton>
        <MenuButton onClick={save}>Save</MenuButton>
      </div>
    </MenuPanel>
  </MenuLayer>
</main>
```

- `pce-theme` is a neutral look with no image files. Override any `--menu-*` variable (fonts, colours, frames) for your own; the full
  list is at the top of `styles.css`.
- The top layer (`active`) owns the keyboard: Escape goes back, arrows and Tab move, and nothing reaches the game.
- `SlotsPanel` works with `createSaveSlots`. `ScreenEffect` goes inside an element with `isolation: isolate`.
- `GameCursor`: your pointer image, hidden while playing with a finger.
