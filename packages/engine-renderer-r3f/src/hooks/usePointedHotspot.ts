"use client";

import { useState, type RefObject } from "react";
import { evaluateCondition, type GameSceneHotspot } from "@pointclick-engine/engine-core";
import { getConditionContext, inGame } from "@pointclick-engine/engine-core/advanced";
import { hotspotAt } from "../adapters/touchAim";
import { useEffect, useGameScope } from "../game";

/** How often it looks again with the mouse still (ms): the camera, or whatever was there, may have moved. */
const AGAIN_MS = 120;

export type PointedHotspot = Omit<GameSceneHotspot, "cursor"> & { /** The one that holds now. */ cursor?: string };
/** With the drawing of the pointer already chosen. */
function withCursor({ cursor, ...hotspot }: GameSceneHotspot): PointedHotspot {
  const name = typeof cursor === "string" ? cursor : cursor?.find(({ when }) => evaluateCondition(when, getConditionContext()))?.name;
  return name === undefined ? hotspot : { ...hotspot, cursor: name };
}

/**
 * What the mouse is over in the scene, inside `ref`; `null` if there is nothing, over a control that covers the scene, or with a finger, which points
 * at nothing until it touches. To name it next to the pointer, or to give this another drawing. It only renders again when it is another one.
 */
export function usePointedHotspot(ref: RefObject<HTMLElement | null>, enabled = true): PointedHotspot | null {
  const scope = useGameScope(), [pointed, setPointed] = useState<PointedHotspot | null>(null);
  useEffect(() => {
    if (!enabled) { setPointed(null); return; }
    let at: { x: number; y: number } | null = null;
    const look = () => setPointed((was) => { const found = at && hotspotAt(at.x, at.y), now = found && inGame(scope, () => withCursor(found)); return now?.id === was?.id && now?.cursor === was?.cursor ? was : now; });
    const move = (e: PointerEvent) => {
      if (!e.isTrusted) return; // those sent again by the touch gestures
      const target = e.target as Node | null;
      at = e.pointerType === "mouse" && target && ref.current?.contains(target) ? { x: e.clientX, y: e.clientY } : null;
      look();
    };
    const away = () => { at = null; look(); };
    window.addEventListener("pointermove", move, true);
    document.documentElement.addEventListener("pointerleave", away);
    const timer = setInterval(() => { if (at) look(); }, AGAIN_MS);
    return () => { window.removeEventListener("pointermove", move, true); document.documentElement.removeEventListener("pointerleave", away); clearInterval(timer); };
  }, [ref, enabled, scope]);
  return enabled ? pointed : null;
}
