import { getPlacedItemsState, type PlacedSceneItem } from "@pointclick-engine/engine-core";
import { getDeclaredScene, getSceneRuleContext, resolveInitialItems } from "@pointclick-engine/engine-core/advanced";

/**
 * Callback with the initial items of a scene. It returns the items to add (it can be `[]`: the scene is marked without adding anything) or `null` to
 * say that the scene gets none and must NOT be marked. A returned item without `sceneId` gets that of the scene.
 */
export type GetInitialPlacedItems = (
  sceneId: string,
  allItems: PlacedSceneItem[],
) => PlacedSceneItem[] | null;

/** The part of the store of placed items used here. */
export type SeedStore = Pick<
  ReturnType<typeof getPlacedItemsState>,
  "items" | "setItems" | "markSceneSeeded" | "isSceneSeeded"
>;

/**
 * Adds the initial items of a scene, only once. Idempotent. Returns true if it marked the scene. In order: first `scene.initialItems` (declarative,
 * evaluated against the state before adding anything); then `getInitialPlacedItems`, which already sees the declarative ones and adds its own.
 * Without either, or if the scene already had them, it does nothing. If the scene declares `initialItems` it is marked even if the callback returns
 * `null`.
 */
export function seedSceneItems(
  sceneId: string,
  getInitialPlacedItems: GetInitialPlacedItems | undefined,
  state: SeedStore = getPlacedItemsState(),
): boolean {
  const declared = getDeclaredScene(sceneId)?.initialItems;
  if (!getInitialPlacedItems && !Array.isArray(declared)) return false;
  if (state.isSceneSeeded(sceneId)) return false;
  const fromScene = resolveInitialItems(sceneId, declared, getSceneRuleContext(sceneId, state.items));
  const base = fromScene ? [...state.items, ...fromScene] : state.items;
  const fromCallback = getInitialPlacedItems?.(sceneId, base) ?? null;
  if (fromScene === null && fromCallback === null) return false;
  const owned = (fromCallback ?? []).map((item) =>
    item.sceneId === undefined ? { ...item, sceneId } : item,
  );
  const added = [...(fromScene ?? []), ...owned];
  if (added.length > 0) state.setItems([...state.items, ...added]);
  state.markSceneSeeded(sceneId);
  return true;
}
