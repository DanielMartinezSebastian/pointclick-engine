---
title: Conversations
summary: People, trees of answers, and what to do when both sides will not stop talking.
---

A conversation is a set of nodes. A node can say something, do something, and offer answers.

```ts
import { act, cond, dialogue } from "@pointclick-engine/engine-core";

export const ferryman = dialogue.define("ferryman", "hello",
  dialogue.node("hello", {
    speaker: "ferryman",
    line: "ferryman.hello",
    choices: [
      dialogue.choice("ask.crossing", { next: "price" }),
      dialogue.choice("give.coin", { when: cond.hasItem("coin"), next: "deal", do: [act.removeItem("coin")] }),
      dialogue.choice("ask.beard", { once: true, next: "beard" }),
      dialogue.choice("bye"),
    ],
  }),
  dialogue.node("price", { speaker: "ferryman", line: "ferryman.price", next: "hello" }),
  dialogue.node("beard", { speaker: "ferryman", line: "ferryman.beard", next: "hello" }),
  dialogue.node("deal", { speaker: "ferryman", line: "ferryman.deal", do: [act.setFlag("ferry.ready")] }),
);
```

- An answer without `next` ends the conversation.
- `when` hides an answer, and `once` offers it only the first time.
- Answers can be picked with the pointer, a finger, the arrows, W and S, or 1 to 9.

## Somebody to talk to

```ts
import { act, otherwise, sceneAuthoring, type GameSceneNpc } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();

export const npc: GameSceneNpc = {
  id: "ferryman",
  name: "Ferryman",
  characterId: "ferryman",
  position: at.standAt(1300, 860),
  facing: "west",
  dialogueId: "ferryman",
  verbs: { look: [otherwise(act.say("ferryman.look"))] },
};
```

An NPC can also follow the player, walk its own round, or work in a room nobody is looking at. Those run in the background, in their own lane, so
the cook keeps cooking while you argue with the captain.

## Moving things along

A click, a tap, Space or `.` finishes the line, and the next one starts. `skipKeys` on the viewport changes the keys.

Text stays up for as long as it takes to read. With a recording, for as long as the recording: see [Sound and settings](/docs/sound-and-settings).

## Where the words go

A bubble stays with whoever speaks. If the camera moves on, the words go with the scene, and do not slide over the picture like a sticker on a train window.

For a text of your own, `createSpeechAnchor` (of `@pointclick-engine/engine-renderer-r3f/advanced`) does the same and one thing more: it waits until the camera has got to whoever is going to
speak. In a cutscene, take it there first with `act.lookAt`, and then say the line.

## Your own look

`speechBubble` and `dialogueChoices` on `GameViewport` take your components. The keyboard is one hook away:

```tsx
import { useChoiceKeys, type DialogueChoicesProps } from "@pointclick-engine/engine-renderer-r3f";

export function Answers({ choices, onChoose }: DialogueChoicesProps) {
  const [active, setActive] = useChoiceKeys(choices, onChoose);
  return (
    <ul>
      {choices.map(({ index, text }, i) => (
        <li key={index} aria-current={i === active} onPointerEnter={() => setActive(i)} onClick={() => onChoose(index)}>{text}</li>
      ))}
    </ul>
  );
}
```
