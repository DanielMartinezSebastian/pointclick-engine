import type { GameCommand, GameCommandType } from "./types";

type Executor<T extends GameCommandType> = (
  cmd: Extract<GameCommand, { type: T }>,
) => void;

type ExecutorMap = {
  [K in GameCommandType]?: Executor<K>;
};

/**
 * Type-safe command dispatcher.
 *
 * It knows nothing about the stores, React or R3F: the runtime (`createGameRuntime`) wires it to them by registering executors with `register()`.
 *
 * - A command without an executor calls `onUnknown` (`console.warn` by default) and returns.
 * - Several `register()` for the same type: the last one wins.
 * - `register()` returns an `unsubscribe` that removes the executor.
 *
 * See ADR-0006.
 */
export class CommandHandler {
  private executors: ExecutorMap = {};
  private unknownLogger: (cmd: GameCommand) => void;

  constructor(opts?: { onUnknown?: (cmd: GameCommand) => void }) {
    this.unknownLogger =
      opts?.onUnknown ??
      ((cmd) => console.warn(`[CommandHandler] no executor for: ${cmd.type}`));
  }

  /**
   * Registers an executor for a type of command, replacing the one it had.
   * @returns unsubscribe: call it to remove the executor.
   */
  register<T extends GameCommandType>(type: T, executor: Executor<T>): () => void {
    (this.executors as Record<string, unknown>)[type] = executor;
    return () => {
      delete (this.executors as Record<string, unknown>)[type];
    };
  }

  /** Runs a command. Sync, fire-and-forget. Without an executor for its type, it calls `onUnknown`. */
  execute(cmd: GameCommand): void {
    const executor = (
      this.executors as Record<string, Executor<GameCommandType> | undefined>
    )[cmd.type];
    if (!executor) {
      this.unknownLogger(cmd);
      return;
    }
    (executor as (cmd: GameCommand) => void)(cmd);
  }

  /** For tests and introspection: the types that have an executor. */
  registeredTypes(): GameCommandType[] {
    return Object.keys(this.executors) as GameCommandType[];
  }

  /** Removes every executor. */
  clear(): void {
    this.executors = {};
  }
}
