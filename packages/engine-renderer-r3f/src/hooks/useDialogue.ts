"use client";

import { useCallback, useMemo } from "react";
import { getGameRuntime, useDialogueStore } from "@pointclick-engine/engine-core";
import { boundTo, useGameScope } from "../game";

import { useI18n } from "./useI18n";

export interface DialogueChoiceItem {
  /** Original position in `node.choices`; it is what `dialogue:choose` expects. */
  index: number;
  /** Text, already translated. */
  text: string;
}

export interface UseDialogueResult {
  active: boolean;
  /** Id of the NPC who speaks ("player" or the id of an NPC), if the node says so. */
  speaker?: string;
  choices: DialogueChoiceItem[];
  choose(index: number): void;
  advance(): void;
  end(): void;
}

/** React view of the active conversation, and shortcuts to its commands (`dialogue:*`). */
export function useDialogue(): UseDialogueResult {
  const active = useDialogueStore((s) => s.activeDialogueId !== null);
  const speaker = useDialogueStore((s) => s.speaker);
  const views = useDialogueStore((s) => s.choices);
  const { t } = useI18n();

  const choices = useMemo(
    () => views.map((v) => ({ index: v.index, text: t(v.textKey) })),
    [views, t],
  );
  const choose = useCallback(
    (index: number) => getGameRuntime()?.executeCommand({ type: "dialogue:choose", index }),
    [],
  );
  const advance = useCallback(() => getGameRuntime()?.executeCommand({ type: "dialogue:advance" }), []);
  const end = useCallback(() => getGameRuntime()?.executeCommand({ type: "dialogue:end" }), []);

  return boundTo(useGameScope(), { active, speaker, choices, choose, advance, end });
}
