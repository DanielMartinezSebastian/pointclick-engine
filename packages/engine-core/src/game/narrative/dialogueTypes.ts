import type { Condition } from "./conditions";
import type { Script } from "./actions";

/** Dialogue trees: serialisable data. `dialog*` is the bubble of a single line; `dialogue*` is the conversation with several turns and choices. */
export interface DialogueChoice {
  /** i18n key of the text of the choice. */
  text: string;
  /** The choice is hidden if it does not hold. */
  when?: Condition;
  /** It goes away once chosen (remembered with the flag `dlg.<dialogue>.<node>.<index>`). */
  once?: boolean;
  do?: Script;
  next?: string;
}

export interface DialogueNode {
  id: string;
  /** Id of an NPC, or "player". */
  speaker?: string;
  /** i18n key; without a line, the node only runs `do`. */
  line?: string;
  /** Recording of the line; without it, that of its key. */
  voice?: string;
  /** Effects on entering the node (waited for before going on). */
  do?: Script;
  /** Without visible choices, it goes on to `next`. */
  choices?: DialogueChoice[];
  /** Without next or visible choices, the dialogue ends. */
  next?: string;
}

export interface DialogueDefinition {
  id: string;
  start: string;
  nodes: DialogueNode[];
}

/** Why a conversation ended. */
export type DialogueEndReason = "finished" | "ended" | "cancelled";

/** Optional constructors (like `cond` / `act`): they return plain objects. */
export const dialogue = {
  define: (id: string, start: string, ...nodes: DialogueNode[]): DialogueDefinition => ({
    id,
    start,
    nodes,
  }),
  node: (id: string, props: Omit<DialogueNode, "id"> = {}): DialogueNode => ({ id, ...props }),
  choice: (text: string, props: Omit<DialogueChoice, "text"> = {}): DialogueChoice => ({
    text,
    ...props,
  }),
};
