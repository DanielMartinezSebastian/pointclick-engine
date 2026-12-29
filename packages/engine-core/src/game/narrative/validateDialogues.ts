import type { DialogueDefinition } from "./dialogueTypes";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";
import { refDialogKey, scanCondition, scanScript } from "./validateScan";

/** Checks a dialogue tree: nodes, jumps, `start`, ways out and reachability. */
export function validateDialogue(ctx: ValidationCtx, def: DialogueDefinition): void {
  const base = `dialogue:${def.id}`;
  const nodes = Array.isArray(def.nodes) ? def.nodes : [];
  checkDuplicates(ctx, "dialogue node", base, nodes.map((n) => n?.id));
  const ids = new Set(nodes.map((n) => n?.id));

  const jump = (target: unknown, where: string): void => {
    if (typeof target === "string" && !ids.has(target)) {
      report(ctx, "error", "unknown-dialogue-node", where, `salta a un nodo inexistente: "${target}"`);
    }
  };

  if (!ids.has(def.start)) {
    report(ctx, "error", "unknown-dialogue-start", `${base} > start`, `the starting node does not exist: "${String(def.start)}"`);
  }

  const edges = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node) continue;
    const at = `${base} > node:${node.id}`;
    const out: string[] = [];
    refDialogKey(ctx, node.line, `${at} > line`);
    scanScript(ctx, node.do, `${at} > do`);
    jump(node.next, `${at} > next`);
    if (typeof node.next === "string") out.push(node.next);
    const choices = Array.isArray(node.choices) ? node.choices : [];
    choices.forEach((choice, i) => {
      const cat = `${at} > choices[${i}]`;
      refDialogKey(ctx, choice?.text, `${cat}.text`);
      scanCondition(ctx, choice?.when, `${cat}.when`);
      scanScript(ctx, choice?.do, `${cat}.do`);
      jump(choice?.next, `${cat}.next`);
      if (typeof choice?.next === "string") out.push(choice.next);
    });
    // An empty node says, does, offers and links to nothing: almost certainly something was forgotten.
    if (node.line === undefined && !node.do?.length && !choices.length && node.next === undefined) {
      report(ctx, "error", "dialogue-dead-end", at, "node without a line, effects, choices or a way out (not an intended ending)");
    }
    edges.set(node.id, out);
  }

  const reached = new Set<string>();
  const stack = ids.has(def.start) ? [def.start] : [];
  while (stack.length) {
    const id = stack.pop()!;
    if (reached.has(id)) continue;
    reached.add(id);
    for (const next of edges.get(id) ?? []) if (ids.has(next)) stack.push(next);
  }
  for (const node of nodes) {
    if (node && !reached.has(node.id)) {
      report(ctx, "warning", "unreachable-dialogue-node", `${base} > node:${node.id}`, "node out of reach from the starting one");
    }
  }
}
