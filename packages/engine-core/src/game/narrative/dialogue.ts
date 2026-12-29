import type { CommandHandler } from "../commands/CommandHandler";
import type { GameEvent } from "../events/types";
import { dialogueRegistry } from "../runtime/registry";
import { useDialogueStore, type DialogueChoiceView } from "../state/dialogueStore";
import { getInputLockState } from "../state/inputLockStore";
import { getWorldState } from "../state/worldStateStore";
import type { Action, Script, ScriptRun } from "./actions";
import type { ActionContext, ActionExecutor } from "./actionExecutors";
import { evaluateCondition, getConditionContext } from "./conditions";
import type {
  DialogueChoice,
  DialogueDefinition,
  DialogueEndReason,
  DialogueNode,
} from "./dialogueTypes";

/** Nodes in a row without waiting for the player before it stops (protection against loops). */
export const MAX_DIALOGUE_STEPS = 500;

export interface DialogueEngineDeps {
  emit(event: GameEvent): void;
  runScript(script: Script): ScriptRun;
  registerExecutor(key: string, executor: ActionExecutor): () => void;
}

export interface DialogueEngine {
  /** Ends the active conversation (reason "cancelled") and lets go of the executor. */
  dispose(): void;
}

type Waiting = "dismiss" | "choice";
type VisibleChoice = { view: DialogueChoiceView; choice: DialogueChoice };

interface Session {
  def: DialogueDefinition;
  ctx: ActionContext;
  over: boolean;
  steps: number;
  bubbleOpen: boolean;
  visible: VisibleChoice[];
  waiting: { kind: Waiting; release: () => void } | null;
  chosen: number | null;
  wasLocked: boolean;
  offDismissed: () => void;
}

const onceFlag = (d: string, n: string, i: number) => `dlg.${d}.${n}.${i}`;

function computeVisible(def: DialogueDefinition, node: DialogueNode): VisibleChoice[] {
  if (!Array.isArray(node.choices)) return [];
  const ctx = getConditionContext();
  const flags = getWorldState().flags;
  const out: VisibleChoice[] = [];
  node.choices.forEach((choice, index) => {
    if (!choice || typeof choice !== "object") return;
    if (choice.once && flags[onceFlag(def.id, node.id, index)] === true) return;
    if (!evaluateCondition(choice.when, ctx)) return;
    out.push({ view: { index, textKey: choice.text }, choice });
  });
  return out;
}

/**
 * Conversation engine. It ALWAYS runs inside a script (the action `startDialogue`): the `do` of nodes and choices run "inline" (`ctx.runInline`),
 * without going through the queue of the sequencer, so there is no deadlock with the script that contains them.
 */
export function registerDialogueCommands(
  commands: CommandHandler,
  deps: DialogueEngineDeps,
): DialogueEngine {
  let session: Session | null = null;

  function finish(s: Session, reason: DialogueEndReason): void {
    if (s.over) return;
    s.over = true;
    s.offDismissed();
    if (session === s) session = null;
    if (s.bubbleOpen) {
      s.bubbleOpen = false;
      s.ctx.env.execute({ type: "dialog:dismiss" });
    }
    useDialogueStore.getState().clear();
    if (!s.wasLocked) s.ctx.setInputLock(false);
    deps.emit({ type: "dialogue:ended", dialogueId: s.def.id, reason });
    s.waiting?.release();
  }

  /** Waits for the player (closing the bubble, or a choice). */
  async function awaitInput(s: Session, kind: Waiting, arm: () => void): Promise<void> {
    await s.ctx.wait((resolve) => {
      s.waiting = { kind, release: resolve };
      arm();
      return () => {
        s.waiting = null;
      };
    });
    s.ctx.env.enter?.();
    s.steps = 0;
  }

  const stopped = (s: Session) => s.over || s.ctx.isCancelled();

  /** Enters a node; returns the id of the next one, or undefined if it ends. */
  async function enterNode(s: Session, node: DialogueNode): Promise<string | undefined> {
    const { def, ctx } = s;
    const store = useDialogueStore.getState();
    store.enterNode(def.id, node.id, node.speaker, node.line);
    deps.emit({ type: "dialogue:nodeEntered", dialogueId: def.id, nodeId: node.id });
    if (Array.isArray(node.do)) {
      await ctx.runInline(node.do);
      ctx.env.enter?.();
      if (stopped(s)) return undefined;
    }
    s.visible = computeVisible(def, node);
    store.setChoices(s.visible.map((v) => v.view));
    const showLine = () => {
      if (typeof node.line !== "string") return;
      s.bubbleOpen = true;
      ctx.env.execute({
        type: "dialog:trigger",
        dialogKey: node.line!,
        ...(node.voice !== undefined ? { voice: node.voice } : {}),
        ...(node.speaker !== undefined ? { speaker: node.speaker } : {}),
      });
    };
    if (s.visible.length === 0) {
      if (typeof node.line === "string") await awaitInput(s, "dismiss", showLine);
      ctx.env.enter?.();
      return stopped(s) ? undefined : node.next;
    }
    s.chosen = null;
    await awaitInput(s, "choice", showLine);
    ctx.env.enter?.();
    if (stopped(s) || s.chosen === null) return undefined;
    const picked = s.visible.find((v) => v.view.index === s.chosen)!;
    const index = picked.view.index;
    store.setChoices([]);
    deps.emit({ type: "dialogue:choiceMade", dialogueId: def.id, nodeId: node.id, index });
    if (picked.choice.once) {
      ctx.env.execute({ type: "state:setFlag", name: onceFlag(def.id, node.id, index), value: true });
    }
    if (s.bubbleOpen) {
      s.bubbleOpen = false;
      ctx.env.execute({ type: "dialog:dismiss" });
    }
    if (Array.isArray(picked.choice.do)) {
      await ctx.runInline(picked.choice.do);
      ctx.env.enter?.();
      if (stopped(s)) return undefined;
    }
    return picked.choice.next;
  }

  async function runDialogue(id: string, ctx: ActionContext): Promise<void> {
    if (session) {
      console.warn(`[dialogue] startDialogue: there is already an active dialogue, ignored: ${id}`);
      return;
    }
    const def = dialogueRegistry.get(id);
    const s: Session = {
      def: def ?? { id, start: "", nodes: [] },
      ctx,
      over: false,
      steps: 0,
      bubbleOpen: false,
      visible: [],
      waiting: null,
      chosen: null,
      wasLocked: getInputLockState().inputLocked,
      offDismissed: () => {},
    };
    session = s;
    deps.emit({ type: "dialogue:started", dialogueId: id });
    if (!def) {
      console.warn(`[dialogue] dialogue not registered: ${id}`);
      return finish(s, "finished");
    }
    ctx.setInputLock(true);
    s.offDismissed = ctx.env.on("dialog:dismissed", () => {
      s.bubbleOpen = false;
      if (s.waiting?.kind === "dismiss") s.waiting.release();
    });
    const nodes = Array.isArray(def.nodes) ? def.nodes : [];
    let nodeId: string | undefined = def.start;
    while (nodeId !== undefined && !stopped(s)) {
      if (++s.steps > MAX_DIALOGUE_STEPS) {
        console.warn(`[dialogue] ${id}: more than ${MAX_DIALOGUE_STEPS} nodes without input from the player, stopped`);
        break;
      }
      const node = nodes.find((n) => n?.id === nodeId);
      if (!node) {
        console.warn(`[dialogue] ${id}: nodo inexistente: ${nodeId}`);
        break;
      }
      nodeId = await enterNode(s, node);
      ctx.env.enter?.();
    }
    finish(s, ctx.isCancelled() ? "cancelled" : "finished");
  }

  const restore = deps.registerExecutor("startDialogue", (action: Action, ctx) =>
    runDialogue(String((action as { startDialogue: string }).startDialogue), ctx),
  );

  commands.register("dialogue:start", (cmd) => {
    if (session) {
      console.warn(`[dialogue] dialogue:start: there is already an active dialogue, ignored: ${cmd.dialogueId}`);
      return;
    }
    deps.runScript([{ startDialogue: cmd.dialogueId }]);
  });
  commands.register("dialogue:choose", (cmd) => {
    const s = session;
    if (!s || s.waiting?.kind !== "choice" || !s.visible.some((v) => v.view.index === cmd.index)) {
      console.warn(`[dialogue] dialogue:choose: invalid choice: ${String(cmd.index)}`);
      return;
    }
    s.chosen = cmd.index;
    s.waiting.release();
  });
  // Closes the current bubble unless the node is waiting for a choice. It covers the line of the node and also a `say` inside the `do` of a node or a
  // choice, which waits for the same `dialog:dismissed`: without this the conversation got stuck on that `say`.
  commands.register("dialogue:advance", () => {
    if (session && session.waiting?.kind !== "choice") session.ctx.env.execute({ type: "dialog:dismiss" });
  });
  commands.register("dialogue:end", () => {
    if (session) finish(session, "ended");
  });

  return {
    dispose() {
      if (session) finish(session, "cancelled");
      restore();
    },
  };
}
