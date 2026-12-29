// JOBS_SPEECH = 4265. Conditions of the questions: vars117 (advice), 118 (way out), 119 (guards/workshop).
import { act, cond, dialogue, type Action, type DialogueChoice } from "@pointclick-engine/engine-core";
import { JOBS_AWAY, SANDWICH, SPANNER } from "./ids";

const line = (speaker: "player" | "jobsworth" | "joey", id: number) => act.say(`t.${id}`, speaker);
export const jobsLines = (...list: ["player" | "jobsworth" | "joey", number][]): Action[] => list.map(([speaker, id]) => line(speaker, id));
const ask = (id: number, options: Omit<DialogueChoice, "text"> = {}) =>
  dialogue.choice(`t.${id}`, { next: "root", ...options, do: [line("player", id), ...(options.do ?? [])] });
const progress = (name: string, equals: number) => cond.flag(`jobs.${name}`, { equals });
const step = (name: string, value: number) => act.setFlag(`jobs.${name}`, value);
const recycleJoey = cond.all(cond.flag("joey.back"), cond.flag("joey.mood"));
const remarkRobot = cond.all(cond.flag("joey.back"), cond.not(cond.flag("jobs.robotRemarked")));

export const JOBS_GREETING: Action[] = [
  ...jobsLines(["jobsworth", 4097], ["player", 4098], ["jobsworth", 4099], ["jobsworth", 4267], ["player", 4268], ["player", 4442]),
  act.setFlag("jobs.met"),
];
export const JOBS_ROBOT_REMARK = jobsLines(["jobsworth", 4469], ["player", 4470], ["jobsworth", 4471]);

export const JOBS_TALK = dialogue.define("bass.jobsworth", "root",
  dialogue.node("root", { choices: [
    ask(4314, { when: cond.not(cond.flag("jobs.council")), do: [
      ...jobsLines(["jobsworth", 4315], ["jobsworth", 4406], ["player", 4339], ["jobsworth", 4342], ["jobsworth", 4343], ["player", 4340], ["jobsworth", 4341]), step("council", 1), act.setFlag("jobs.named"),
    ] }),
    ask(4232, { when: progress("council", 1), do: [...jobsLines(["jobsworth", 4259], ["player", 4260], ["jobsworth", 4261]), step("council", 2)] }),
    ask(102, { when: progress("council", 2), do: [...jobsLines(["jobsworth", 103], ["jobsworth", 4372], ["player", 4374], ["jobsworth", 4493]), step("council", 3)] }),
    ask(4316, { when: progress("council", 3), do: [...jobsLines(["jobsworth", 4317], ["jobsworth", 4318], ["player", 4319], ["jobsworth", 4320], ["jobsworth", 4321]), step("council", 4)] }),
    ask(4164, { when: cond.all(cond.not(cond.flag("jobs.exit")), cond.not(recycleJoey)), do: [...jobsLines(["jobsworth", 4231]), step("exit", 1)] }),
    ask(4164, { when: cond.all(cond.not(cond.flag("jobs.exit")), recycleJoey), do: [
      ...jobsLines(["jobsworth", 4231], ["player", 4482], ["joey", 4275], ["joey", 4277]), act.setFlag("joey.mood", 0), step("exit", 1),
    ] }),
    ask(4270, { when: progress("exit", 1), do: [...jobsLines(["jobsworth", 4272], ["jobsworth", 4566]), step("exit", 2)] }),
    ask(4324, { when: progress("exit", 2), do: [...jobsLines(["jobsworth", 4325], ["jobsworth", 4326], ["player", 4327], ["jobsworth", 4328]), step("exit", 3)] }),
    ask(4334, { when: progress("exit", 3), do: [...jobsLines(["jobsworth", 4337]), step("exit", 4)] }),
    ask(4572, { when: cond.all(progress("exit", 4), cond.flag("loader.seen")), do: [...jobsLines(["jobsworth", 4573], ["jobsworth", 4574], ["jobsworth", 4576]), step("exit", 5), act.setFlag("loader.diagnosed")] }),
    ask(4251, { when: cond.not(cond.flag("jobs.workshop")), do: jobsLines(["jobsworth", 4252], ["jobsworth", 4253]), next: "guards" }),
    ask(4103, { when: progress("workshop", 1), do: jobsLines(["jobsworth", 4104]), next: "workshop" }),
    ask(4128, { when: progress("workshop", 2), do: [...jobsLines(["jobsworth", 4242], ["jobsworth", 4263]), step("workshop", 3)] }),
    ask(4312, { when: cond.not(remarkRobot), do: jobsLines(["jobsworth", 4313]), next: undefined }),
    ask(4312, { when: remarkRobot, do: [
      ...jobsLines(["jobsworth", 4313], ["jobsworth", 4473]), ...JOBS_ROBOT_REMARK, act.setFlag("jobs.robotRemarked"),
    ], next: undefined }),
  ] }),
  dialogue.node("guards", { choices: [
    ask(4254, { do: [...jobsLines(["jobsworth", 4256], ["jobsworth", 4257]), step("workshop", 1)] }),
    ask(4255, { do: [...jobsLines(["jobsworth", 4258], ["jobsworth", 4402]), step("workshop", 1)] }),
  ] }),
  dialogue.node("workshop", { choices: [
    ask(4105, { do: [...jobsLines(["player", 4106], ["player", 4107], ["jobsworth", 4108], ["jobsworth", 4109], ["jobsworth", 4110]), step("workshop", 2)] }),
    ask(4140, { do: [...jobsLines(["jobsworth", 4211], ["jobsworth", 4141], ["jobsworth", 4142]), step("workshop", 2)] }),
  ] }),
);

export const JOBS_ITEM_REPLIES = {
  bar: [line("player", 72), line("jobsworth", 12), line("player", 13), line("jobsworth", 14)],
  "joey-board": jobsLines(["player", 69], ["jobsworth", 70], ["jobsworth", 71]),
  [SPANNER]: [act.startDialogue("bass.jobsworth-spanner")],
  [SANDWICH]: [act.startDialogue("bass.jobsworth-sandwich")],
};
export const JOBS_ITEM_DIALOGUES = [
  dialogue.define("bass.jobsworth-spanner", "intro", dialogue.node("intro", {
    do: jobsLines(["player", 74], ["jobsworth", 28]), next: "choice",
  }), dialogue.node("choice", { choices: [
    ask(29, { do: [...jobsLines(["jobsworth", 30], ["jobsworth", 31], ["jobsworth", 4187], ["player", 4188]), act.setFlag("jobs.spannerAcknowledged")], next: undefined }),
    ask(32, { do: [...jobsLines(["jobsworth", 33], ["player", 34], ["jobsworth", 35], ["jobsworth", 4190]), act.setFlag("jobs.spannerAcknowledged")], next: undefined }),
  ] })),
  dialogue.define("bass.jobsworth-sandwich", "intro", dialogue.node("intro", {
    do: jobsLines(["player", 73], ["jobsworth", 15]), next: "choice",
  }), dialogue.node("choice", { choices: [
    ask(7, { do: [...jobsLines(["jobsworth", 17], ["player", 18], ["jobsworth", 19], ["jobsworth", 20]), act.setFlag("jobs.sandwichAcknowledged")], next: undefined }),
    ask(4456, { do: [...jobsLines(["jobsworth", 22], ["jobsworth", 23], ["jobsworth", 24], ["player", 25], ["jobsworth", 26], ["jobsworth", 27]), act.setFlag("jobs.sandwichAcknowledged")], next: undefined }),
  ] })),
];
export const JOBS_PRESENT = cond.not(cond.flag(JOBS_AWAY));
