import { expect, it } from "vitest";
import { createGameRuntime, validateContent, type GameCharacter } from "../index";
import { getCharacterState, withWork } from "../advanced";

const ROBOT: GameCharacter = { id: "robot", src: "/robot.glb", turn: 90, pace: 0.8, clips: { idle: "Idle", walk: "Walking" }, actions: { wave: { clip: "Wave", seconds: 1.5 } }, lead: true };
const said = (...characters: GameCharacter[]) => validateContent({ scenes: [], items: [], characters }).map(({ severity, code, where }) => [severity, code, where]);

it("a runtime knows those of its content, and forgets those of the one before", () => {
  const first = createGameRuntime({ characters: [ROBOT] });
  expect(first.getCharacters()).toEqual({ robot: ROBOT });
  expect(getCharacterState().characters.robot).toBe(ROBOT);
  first.dispose();
  const second = createGameRuntime({});
  expect(second.getCharacters()).toEqual({});
  second.dispose();
});

it("says what is wrong with them", () => {
  expect(said(ROBOT)).toEqual([]);
  expect(said({ ...ROBOT, clips: { idle: "Idle" } })).toEqual([["warning", "no-walk-clip", "character:robot > clips"]]);
  expect(said({ ...ROBOT, src: "", scale: 0, pace: -1, turn: Number.NaN, clips: { walk: "" }, actions: { wave: { clip: "Wave", seconds: 0 } } }).filter(([severity]) => severity === "error").map(([, , where]) => where))
    .toEqual(["src", "scale", "pace", "turn", "clips.walk", "actions.wave"].map((key) => `character:robot > ${key}`));
  expect(said(ROBOT, { ...ROBOT, id: "other" })).toContainEqual(["error", "several-leads", "characters"]);
  expect(said(ROBOT, { ...ROBOT, lead: false })).toContainEqual(["error", "duplicate-id", "characters"]);
});

it("what was done in an editor can bring the first one of a game", () => {
  const made = withWork({ scenes: [], items: [] } as { scenes: []; items: []; characters?: GameCharacter[] }, { version: 1, changes: { "characters/robot": ROBOT, "characters/robot/scale": 1.2 }, sprites: {} });
  expect(made.characters).toEqual([{ ...ROBOT, scale: 1.2 }]);
});
