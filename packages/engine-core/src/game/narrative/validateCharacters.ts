import type { GameCharacter } from "../types";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";

const isName = (value: unknown) => typeof value === "string" && value.trim() !== "", isPositive = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0;

/** Who is written in the content: their file, their clips, and that only one of them is played. */
export function validateCharacters(ctx: ValidationCtx, characters: readonly GameCharacter[]): void {
  checkDuplicates(ctx, "character", "characters", characters.map(({ id }) => id));
  for (const { id, src, scale, turn, pace, runPace, clips, actions } of characters) {
    const bad = (key: string, message: string) => report(ctx, "error", "invalid-character", `character:${id} > ${key}`, message);
    if (!isName(src)) bad("src", "src must be the address of a GLB");
    if (scale !== undefined && !isPositive(scale)) bad("scale", "scale must be a number > 0");
    if (pace !== undefined && !isPositive(pace)) bad("pace", "pace must be a number > 0");
    if (runPace !== undefined && !isPositive(runPace)) bad("runPace", "runPace must be a number > 0");
    if (turn !== undefined && !Number.isFinite(turn)) bad("turn", "turn must be a number, in degrees");
    for (const [key, clip] of Object.entries(clips ?? {})) if (!isName(clip)) bad(`clips.${key}`, "it must be the name of a clip");
    for (const [name, gesture] of Object.entries(actions ?? {})) if (!isName(gesture?.clip) || !isPositive(gesture.seconds)) bad(`actions.${name}`, "it needs the name of a clip and its seconds, > 0");
    if (!clips?.walk) report(ctx, "warning", "no-walk-clip", `character:${id} > clips`, `"${id}" has no clip to walk with: it slides`);
  }
  const leads = characters.filter(({ lead }) => lead);
  if (leads.length > 1) report(ctx, "error", "several-leads", "characters", `only one can be played: ${leads.map(({ id }) => `"${id}"`).join(", ")}`);
}
