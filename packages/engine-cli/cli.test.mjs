import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = (path) => fileURLToPath(new URL(path, import.meta.url)), GAME = here("../create-pointclick-game/template-mist-post/src/game/content.ts"), TEXTS = here("../create-pointclick-game/template-mist-post/src/game/texts.ts");
const pointclick = (args, input = "") => { const { status, stdout } = spawnSync(process.execPath, [here("./index.mjs"), ...args], { input, encoding: "utf8" }); return { status, answers: stdout.trim().split("\n").map((line) => JSON.parse(line)) }; };

describe("pointclick", () => {
  it("says what there is", () => expect(pointclick([])).toMatchObject({ status: 0, answers: [{ ok: true, value: { commands: { explore: expect.any(String) } } }] }));
  it("validates", () => expect(pointclick(["validate", GAME])).toMatchObject({ status: 0, answers: [{ ok: true, value: { errors: 0 } }] }));
  it("finds how Mist Post is finished, and plays it again", () => {
    const { status, answers: [found] } = pointclick(["explore", GAME, "--end", "the-end"]); expect(status).toBe(0); expect(found.value).toMatchObject({ finishable: true, complete: true, deadEnds: [] });
    const file = join(mkdtempSync(join(tmpdir(), "pointclick-")), "walkthrough.json"); writeFileSync(file, JSON.stringify(found.value.path));
    const walked = pointclick(["walk", GAME, file, "--end", "the-end"]); expect(walked.status).toBe(0); expect(walked.answers[0].value.steps).toHaveLength(found.value.path.length);
    writeFileSync(file, JSON.stringify(found.value.path.slice(0, 2))); expect(pointclick(["walk", GAME, file, "--end", "the-end"])).toMatchObject({ status: 1, answers: [{ error: { code: "not-finished" } }] });
  });
  it("plays an order for each line, and what is wrong does not stop it", () => {
    const { status, answers } = pointclick(["play", GAME, "--texts", `${TEXTS}#TEXTS`], '"observe"\nlegalActions\n{"do":"interact","verb":"use","on":"hook"}\n{"do":"interact","verb":"use","on":"moon"}\n{oh\nobserve\n');
    expect(status).toBe(1); expect(answers).toHaveLength(7);
    expect(answers[0].value.things.map(({ id }) => id)).toContain("hook"); expect(answers[2].value.length).toBeGreaterThan(3); expect(answers[3].value.gained).toHaveLength(1);
    expect(answers.map(({ ok }) => ok)).toEqual([true, true, true, true, false, false, true]); expect(answers[4].error.code).toBe("not-now"); expect(answers[5].error.code).toBe("bad-json");
  });
  it("tells what is missing in the order", () => {
    expect(pointclick(["explore", GAME])).toMatchObject({ status: 2, answers: [{ error: { code: "no-end" } }] });
    expect(pointclick(["dance"])).toMatchObject({ status: 2, answers: [{ error: { code: "no-such-command" } }] });
    expect(pointclick(["validate", TEXTS])).toMatchObject({ status: 2, answers: [{ error: { code: "no-content" } }] });
    expect(pointclick(["validate", "nowhere.ts"])).toMatchObject({ status: 2, answers: [{ error: { code: "cannot-read" } }] });
    expect(pointclick(["play", GAME, "--seed", "x"])).toMatchObject({ status: 2, answers: [{ error: { code: "bad-option" } }] });
  });
}, 60_000);
