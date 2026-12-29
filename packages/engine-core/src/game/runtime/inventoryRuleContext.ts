import type { InventoryRuleContext } from "../logic/rules/inventoryRules";
import type { ItemDefinition, ItemInteractionRule } from "../types";
import type { GameItemConfig, GameItemRule } from "./types";

type ItemsSource =
  | Record<string, GameItemConfig>
  | (() => Record<string, GameItemConfig>);

const INTERACTION_OUTCOMES: ReadonlySet<string> = new Set(["place", "consume", "return"]);

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/**
 * An interaction rule only admits place/consume/return. `GameItemRule` is wider (it includes outcomes such as "rule-miss"), so it is checked at run
 * time and the type narrowed without `as any`.
 */
function toInteractionRule(rule: GameItemRule): ItemInteractionRule | null {
  if (!INTERACTION_OUTCOMES.has(rule.outcome)) return null;
  const outcome = rule.outcome as ItemInteractionRule["outcome"];
  return { ...rule, outcome };
}

/**
 * Builds the `InventoryRuleContext` that the inventory rules take (`resolveInventoryDropHitDecision`, `resolvePickupPlacedItemDecision`...) from a
 * registry of items.
 *
 * `items` can be the registry or a function that returns it; with a function, it is read on EVERY use, so items registered later or a new runtime
 * show up without making the context again.
 *
 * A rule whose `outcome` is not place/consume/return is not a valid interaction rule. What happens then is safe and has no effects:
 * - `resolveItemRule` returns `null` for that interaction (the chosen rule, be it the specific one or `defaultRule`, does not fall back to another).
 *   The inventory rules turn it into "rule-miss": the item is NOT consumed or placed, and the default failure line is shown.
 * - `getItemDefinition` leaves those rules out of `interactionRules` and replaces an invalid `defaultRule` with `{ outcome: "return" }` (keeping
 *   `missDialogKey`), so that what it returns is a valid `ItemDefinition`.
 * - It warns once per rule with `console.warn`.
 *
 * An unknown item returns `null` in both functions.
 */
export function createInventoryRuleContext(items: ItemsSource): InventoryRuleContext {
  const read = (): Record<string, GameItemConfig> =>
    typeof items === "function" ? items() : items;
  const warned = new Set<string>();

  const warnInvalid = (itemId: string, where: string, rule: GameItemRule) => {
    const key = `${itemId}|${where}`;
    if (warned.has(key)) return;
    warned.add(key);
    console.warn(
      `[inventory] item "${itemId}" ${where}: outcome "${String(rule.outcome)}" is not a valid interaction outcome (place|consume|return); rule ignored`,
    );
  };

  const getConfig = (itemId: string): GameItemConfig | null => {
    const registry = read();
    return hasOwn(registry, itemId) ? (registry[itemId] ?? null) : null;
  };

  return {
    getItemDefinition: (itemId: string): ItemDefinition | null => {
      const config = getConfig(itemId);
      if (!config) return null;

      const interactionRules: Record<string, ItemInteractionRule> = {};
      for (const [interactionId, rule] of Object.entries(config.interactionRules)) {
        const valid = toInteractionRule(rule);
        if (valid) interactionRules[interactionId] = valid;
        else warnInvalid(itemId, `interactionRules["${interactionId}"]`, rule);
      }

      let defaultRule = toInteractionRule(config.defaultRule);
      if (!defaultRule) {
        warnInvalid(itemId, "defaultRule", config.defaultRule);
        defaultRule = { outcome: "return", missDialogKey: config.defaultRule.missDialogKey };
      }

      return {
        id: config.id,
        name: config.name,
        spriteUrl: config.spriteUrl,
        descriptionDialogKey: config.descriptionDialogKey,
        pickupSoundUrl: config.pickupSoundUrl,
        dropSoundUrl: config.dropSoundUrl,
        interactionRules,
        defaultRule,
      };
    },

    resolveItemRule: (itemId: string, interactionId: string): ItemInteractionRule | null => {
      const config = getConfig(itemId);
      if (!config) return null;

      const isSpecific = hasOwn(config.interactionRules, interactionId);
      const raw = isSpecific ? config.interactionRules[interactionId]! : config.defaultRule;
      const valid = toInteractionRule(raw);
      if (!valid) {
        warnInvalid(
          itemId,
          isSpecific ? `interactionRules["${interactionId}"]` : "defaultRule",
          raw,
        );
        return null;
      }
      return valid;
    },
  };
}
