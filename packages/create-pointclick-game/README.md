# create-pointclick-game

Starts a point and click adventure with the [Point & Click Game Engine](https://github.com/DanielMartinezSebastian/pointclick-engine).

```bash
npm create pointclick-game my-adventure
cd my-adventure
npm install
npm run dev
```

You get a small game that can be finished: two rooms, a key, a door, your own verbs, an inventory, title and pause menus, automatic saves,
keyboard and screen reader support, and a test that plays it whole without a screen. Vite, React and TypeScript.

## Its editor

`npm run dev`, and `?editor` in the address: rooms, what can be touched, people, conversations, objects, lights and pixel art are made over the game while it runs, without writing code, and **Ctrl+S** saves in the files of
the project. It is not in what is built. `content.ts` and the editor can be used together, or only one of them.

## A whole adventure to take apart

```bash
npm create pointclick-game my-adventure -- --template mist-post
```

**Mist Post**: three rooms, two people to talk to, eight items, something to combine and an ending, in English and Spanish, with its art. The art was generated with
AI and is CC0: keep it, change it or replace it.
