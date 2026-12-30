"use client";

import type { GameRuntimeEventHandler, RuntimeEventHandler } from "@pointclick-engine/engine-core";

import {
  useGameViewportController,
  type GameViewportControllerOptions,
} from "./useGameViewportController";
import { GameContext, useGameScope } from "../game";
import { GameViewportView, type GameViewportViewProps } from "./GameViewportView";

/** Props of GameViewport (options of the controller + props of the view). */
export type GameViewportProps = Omit<GameViewportControllerOptions, "onRuntimeEvent"> &
  Omit<GameViewportViewProps, "controller"> & {
    /** Switches on the debugging of the viewport. */
    debug?: boolean;
    /**
     * Callback of runtime events (contract v1). It takes the public type (`GameRuntimeEventHandler`) and the one the engine really emits
     * (`RuntimeEventHandler`).
     * @deprecated Use `runtime.on(type, …)`, which has every event. It goes in 1.0.
     */
    onRuntimeEvent?: GameRuntimeEventHandler | RuntimeEventHandler;
  };

/**
 * A playable game in a single component. With the defaults it uses the active runtime (`getGameRuntime()`), without persistence or audio and with the
 * placeholder character. If the host needs the controller for its own UI, it uses `useGameViewportController` and `GameViewportView` apart.
 */
export function GameViewport(props: GameViewportProps) {
  const outer = useGameScope();
  return <GameContext.Provider value={props.runtime?.scope ?? outer}><Playable {...props} /></GameContext.Provider>;
}

function Playable(props: GameViewportProps) {
  const controller = useGameViewportController({
    ...props,
    onRuntimeEvent: props.onRuntimeEvent as RuntimeEventHandler | undefined,
  });
  return <GameViewportView controller={controller} {...props} />;
}
