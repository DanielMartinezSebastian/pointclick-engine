import type { DialogueDefinition } from "./dialogueTypes";
import type { GameItemConfig, GamePlayerConfig, GameSceneConfig } from "../runtime/types";
import type { GameCharacter, GameVerb, PlayerLight } from "../types";

/** An issue in the content: an error breaks the game, a warning smells bad. */
export interface ContentIssue {
  severity: "error" | "warning";
  /** Codigo estable, p. ej. "unknown-item", "unknown-scene", "unknown-dialogue-node". */
  code: string;
  /** Readable path: "scene:town > hotspot:well > verbs.use[0].do[2]". */
  where: string;
  message: string;
}

/** All the declarative content of a game, as it is passed to `createGameRuntime`. */
export interface GameContent {
  scenes: GameSceneConfig[];
  items: GameItemConfig[];
  dialogues?: DialogueDefinition[];
  /** Who is made of a 3D model (`GameRuntimeConfig.characters`). */
  characters?: GameCharacter[];
  /** The playable characters (`GameRuntimeConfig.players`). */
  players?: readonly GamePlayerConfig[];
  /** The verbs of the game (`GameRuntimeConfig.verbs`). By default, talk, use and look. */
  verbs?: readonly GameVerb[];
  /** Known text keys; if given, the keys of `say`, `label`, `line` and `text` are checked. */
  dialogKeys?: ReadonlySet<string>;
  /** Names of the `call` handlers the host registers. */
  handlers?: ReadonlySet<string>;
  /** The player's light (`GameRuntimeConfig.playerLight`). */
  playerLight?: PlayerLight;
  /** Flags set by the host or a tool, not by a script (the test night of a lab, for example): reading them does not give `flag-never-set`. */
  externalFlags?: ReadonlySet<string>;
}

/** State shared by one validation run (private to the validator). */
export interface ValidationCtx {
  issues: ContentIssue[];
  content: GameContent;
  sceneIds: Set<string>;
  itemIds: Set<string>;
  dialogueIds: Set<string>;
  /** Interaction ids by scene. */
  interactions: Map<string, Set<string>>;
  /** Items that something gives or places. */
  provided: Set<string>;
  /** Flag -> first place where it is read / set. */
  flagsRead: Map<string, string>;
  flagsWritten: Map<string, string>;
  /** Scene -> scenes one can go to from it. */
  sceneEdges: Map<string, Set<string>>;
}

export function report(
  ctx: ValidationCtx,
  severity: ContentIssue["severity"],
  code: string,
  where: string,
  message: string,
): void {
  ctx.issues.push({ severity, code, where, message });
}

/** Reports the duplicates of `ids` (in order) under `where`. */
export function checkDuplicates(
  ctx: ValidationCtx,
  kind: string,
  where: string,
  ids: ReadonlyArray<string | undefined>,
): void {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const id of ids) {
    if (typeof id !== "string") continue;
    if (seen.has(id)) dup.add(id);
    seen.add(id);
  }
  for (const id of dup) {
    report(ctx, "error", "duplicate-id", where, `duplicate ${kind}: "${id}"`);
  }
}
