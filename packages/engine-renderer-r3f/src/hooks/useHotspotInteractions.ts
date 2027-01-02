"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  getGameRuntime,
  getInputLockState,
  getVerbState,
  useInputLockStore,
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useVerbStore,
  useWorldStateStore,
  type ConditionContext,
  type GameSceneHotspot,
  type Verb,
} from "@pointclick-engine/engine-core";
import { boundTo, useEffect, useGameScope } from "../game";

import { ENGINE_NO_ACTION_KEY, ensureEngineTexts } from "../i18n/engineTexts";
import { buildVerbLabels, filterVisibleHotspots, planHotspotClick } from "../scene/hotspotLogic";
import { gaitOf } from "../sprite/player/gait";
import { DOUBLE_MS } from "../sprite/player/running";
import { useI18n } from "./useI18n";

const NO_HOTSPOTS: GameSceneHotspot[] = [];

export type HotspotMenuState = {
  hotspot: GameSceneHotspot;
  verbs: Verb[];
  position: { x: number; y: number };
};

export type UseHotspotInteractionsOptions = {
  /** Shows a phrase in the bubble (that of `useGameViewportController`). */
  showSpeechBubble: (text: string, meta?: { dialogKey?: string }) => void;
  /** Cancels the drag from the inventory under way. */
  clearDrag: () => void;
  /** Key of the generic phrase of `hotspot:noAction`. The engine's by default. */
  noActionDialogKey?: string;
};

/** Visible hotspots of the active scene (including those of the NPCs); worked out again when the state changes. */
export function useVisibleHotspots(): GameSceneHotspot[] {
  const hotspots = useSceneStore((s) => s.scene.hotspots);
  const sceneId = useSceneStore((s) => s.sceneId);
  const flags = useWorldStateStore((s) => s.flags);
  const visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots);
  const placedItems = usePlacedItemsStateStore((s) => s.items);
  return useMemo(() => {
    if (!hotspots?.length) return NO_HOTSPOTS;
    const ctx: ConditionContext = { flags, inventory, placedItems, sceneId, visitedSceneIds };
    return filterVisibleHotspots(hotspots, ctx);
  }, [hotspots, flags, inventory, placedItems, sceneId, visitedSceneIds]);
}

/**
 * Interaction with hotspots: a click (default verb or menu), dropping an item (`useItem`) and the generic phrase of `hotspot:noAction`. It respects
 * `inputLocked`.
 */
export function useHotspotInteractions({
  showSpeechBubble,
  clearDrag,
  noActionDialogKey = ENGINE_NO_ACTION_KEY,
}: UseHotspotInteractionsOptions) {
  const hotspots = useVisibleHotspots();
  const sceneId = useSceneStore((s) => s.sceneId);
  const { t, getPhrase, locale } = useI18n();
  const [menu, setMenu] = useState<HotspotMenuState | null>(null);
  const hasHotspots = hotspots.length > 0;

  useEffect(() => {
    if (hasHotspots) ensureEngineTexts();
  }, [hasHotspots]);

  // Latest values by ref: the event listener does not subscribe again when the phrase or the bubble change.
  const latestRef = useRef({ showSpeechBubble, getPhrase, noActionDialogKey });
  useEffect(() => {
    latestRef.current = { showSpeechBubble, getPhrase, noActionDialogKey };
  });

  useEffect(() => {
    if (!hasHotspots) return;
    const runtime = getGameRuntime();
    if (!runtime) return;
    return runtime.on("hotspot:noAction", ({ reason }) => {
      if (reason === "fallback") return; // the verb already answers
      const { showSpeechBubble: show, getPhrase: phrase, noActionDialogKey: key } = latestRef.current;
      show(phrase(key), { dialogKey: key });
    });
  }, [hasHotspots]);

  // Closes the menu on changing scene or when the input is locked.
  useEffect(() => setMenu(null), [sceneId]);
  useEffect(
    () =>
      useInputLockStore.subscribe((s) => {
        if (s.inputLocked) setMenu(null);
      }),
    [],
  );

  const run = useCallback((hotspotId: string, verb: Verb, itemId?: string) => {
    getGameRuntime()?.executeCommand({
      type: "hotspot:interact",
      hotspotId,
      verb,
      ...(itemId !== undefined ? { itemId } : {}),
    });
  }, []);

  const lastRef = useRef<{ id: string; at: number } | null>(null);
  /** A click on a hotspot at `position` (screen pixels). */
  const activate = useCallback(
    (hotspot: GameSceneHotspot, position: { x: number; y: number }) => {
      if (getInputLockState().inputLocked) return;
      // The second of two clicks on the same thing: they are already on their way, and what is asked for is haste.
      const now = performance.now(), again = lastRef.current?.id === hotspot.id && now - lastRef.current.at < DOUBLE_MS; lastRef.current = { id: hotspot.id, at: now };
      if (again && useSceneStore.getState().playerWalkingState?.isActive) { gaitOf.get().hurry = true; return; }
      // With a half-said order (a verb panel), the click finishes it.
      const { selected, itemId, select } = getVerbState();
      if (selected !== null) {
        select(null);
        run(hotspot.id, selected, itemId ?? undefined);
        return;
      }
      const world = useWorldStateStore.getState();
      const ctx: ConditionContext = {
        flags: world.flags,
        inventory: useInventoryStateStore.getState().slots,
        placedItems: usePlacedItemsStateStore.getState().items,
        sceneId: useSceneStore.getState().sceneId,
        visitedSceneIds: world.visitedSceneIds,
      };
      const plan = planHotspotClick(hotspot, ctx);
      if (plan.kind === "menu") setMenu({ hotspot, verbs: plan.verbs, position });
      else run(hotspot.id, plan.verb);
    },
    [run],
  );

  /** Drops an item of the inventory on a hotspot. */
  const dropItem = useCallback(
    (hotspot: GameSceneHotspot, itemId: string) => {
      clearDrag();
      if (getInputLockState().inputLocked) return;
      const { selected, select } = getVerbState();
      select(null);
      run(hotspot.id, selected ?? "useItem", itemId);
    },
    [clearDrag, run],
  );

  const select = useCallback(
    (verb: Verb) => {
      if (menu && !getInputLockState().inputLocked) run(menu.hotspot.id, verb);
      setMenu(null);
    },
    [menu, run],
  );
  const closeMenu = useCallback(() => setMenu(null), []);
  // The texts of the engine are registered before translating: on the first render the effect above has not run yet, and the labels would come out as
  // raw keys.
  const verbs = useVerbStore((s) => s.verbs);
  const labels = useMemo(() => {
    ensureEngineTexts();
    return buildVerbLabels(t, verbs);
  }, [t, verbs, locale]); // `t` is always the same: the language goes apart

  return boundTo(useGameScope(), { hotspots, menu, labels, activate, dropItem, select, closeMenu });
}
