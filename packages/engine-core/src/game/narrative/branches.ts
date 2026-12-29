import { evaluateCondition, type ConditionContext } from "./conditions";
import type { Branch, Script } from "./actions";

/** Script of the first branch that holds (without `when` = always), or `null`. */
export function pickBranch(branches: Branch[] | undefined, ctx: ConditionContext): Script | null {
  if (!Array.isArray(branches)) return null;
  for (const b of branches) {
    if (evaluateCondition(b?.when, ctx)) return Array.isArray(b?.do) ? b.do : [];
  }
  return null;
}
