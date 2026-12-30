/**
 * Generic walk through scripts and conditions, for the validator. It is the ONLY place that knows the shape of actions and conditions: a new one only
 * has to be taught here. Pure: it does not read stores or registries.
 */

export const ACTION_KINDS = [
  "branch",
  "waitForFlag",
  "waitUntil",
  "addFlag",
  "setRandom",
  "loop",
  "leave",
  "say",
  "setFlag",
  "giveItem",
  "removeItem",
  "placeItem",
  "removePlacedItem",
  "changeScene",
  "walkTo",
  "placePlayer",
  "playAs",
  "wait",
  "playSfx",
  "startDialogue",
  "lockInput",
  "emit",
  "call",
  "focus",
  "lookAt",
  "lookBack",
  "animate",
  "npcWalkTo",
  "face",
  "cover",
  "uncover",
] as const;

/** In the order in which `evaluateCondition` recognises them. */
export const CONDITION_KINDS = [
  "flag",
  "hasItem",
  "itemPlaced",
  "inScene",
  "visited",
  "all",
  "any",
  "not",
] as const;

type Node = Record<string, unknown>;

export interface WalkVisitor {
  /** A recognised action (`kind` is its distinctive key). */
  action?(kind: string, action: Node, where: string): void;
  /** A recognised condition; `all`/`any`/`not` are reported too, and then walked through. */
  condition?(kind: string, condition: Node, where: string): void;
  /** Something that is not a known action/condition. */
  unknown?(what: "action" | "condition" | "branch", node: unknown, where: string): void;
}

const isObj = (x: unknown): x is Node => x !== null && typeof x === "object" && !Array.isArray(x);

export function detectKind(node: Node, kinds: readonly string[]): string | undefined {
  return kinds.find((k) => k in node);
}

export function walkCondition(cond: unknown, where: string, v: WalkVisitor): void {
  if (cond === undefined) return;
  const c = isObj(cond) ? cond : null;
  const kind = c ? detectKind(c, CONDITION_KINDS) : undefined;
  if (!c || !kind) return void v.unknown?.("condition", cond, where);
  v.condition?.(kind, c, where);
  if ((kind === "all" || kind === "any") && Array.isArray(c[kind])) {
    (c[kind] as unknown[]).forEach((x, i) => walkCondition(x, `${where}.${kind}[${i}]`, v));
  } else if (kind === "not") {
    walkCondition(c.not, `${where}.not`, v);
  }
}

export function walkScript(script: unknown, where: string, v: WalkVisitor): void {
  if (script === undefined) return;
  if (!Array.isArray(script)) return void v.unknown?.("action", script, where);
  script.forEach((action, i) => {
    const at = `${where}[${i}]`;
    const a = isObj(action) ? action : null;
    const kind = a ? detectKind(a, ACTION_KINDS) : undefined;
    if (!a || !kind) return void v.unknown?.("action", action, at);
    v.action?.(kind, a, at);
    if (kind === "branch") walkBranches(a.branch, `${at}.branch`, v);
    if (kind === "waitUntil") walkCondition(a.waitUntil, `${at}.waitUntil`, v);
    if (kind === "loop") {
      walkScript(a.loop, `${at}.loop`, v);
      walkCondition(a.while, `${at}.while`, v);
    }
  });
}

/** `where` points to the list of branches (`verbs.use`, for example); each branch adds `[i].when` / `[i].do`. */
export function walkBranches(branches: unknown, where: string, v: WalkVisitor): void {
  if (branches === undefined) return;
  if (!Array.isArray(branches)) return void v.unknown?.("branch", branches, where);
  branches.forEach((b, i) => {
    const at = `${where}[${i}]`;
    if (!isObj(b)) return void v.unknown?.("branch", b, at);
    walkCondition(b.when, `${at}.when`, v);
    walkScript(b.do, `${at}.do`, v);
  });
}
