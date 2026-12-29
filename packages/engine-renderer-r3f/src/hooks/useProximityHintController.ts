import { useRef } from "react";

import { getRandomPhrase as engineGetRandomPhrase } from "@pointclick-engine/engine-core";
import type {
  GameSceneInteractionFull,
  PlacedSceneItem,
} from "@pointclick-engine/engine-core";
import { useEffect } from "../game";

type SceneInteraction = GameSceneInteractionFull;

const defaultGetPhrase = (key: string): string => engineGetRandomPhrase(key);

/** Largest radius (in world units, XZ) for the proximity hint. "Very close" = within 1.8 units of the middle of the target. */
const PROXIMITY_RADIUS = 1.8;

/** Least time between hints of the SAME target (ms). It avoids spam if the character stands close by. */
const HINT_COOLDOWN_MS = 10_000;

type ShowSpeechBubble = (
  text: string,
  meta?: { source?: "inventory" | "debug"; dialogKey?: string },
) => void;

/**
 * Notices when the character comes close to a target with `hintDialogKeys`, and shows a hint.
 *
 * - Only on ENTERING the zone (edge-triggered, not continuous).
 * - With a cooldown per interaction, so as not to repeat itself.
 * - It picks "empty" or "occupied" depending on whether there is an item placed on that target.
 */
export function useProximityHintController({
  playerPosition,
  interactions,
  placedItems,
  showSpeechBubble,
  getPhrase = defaultGetPhrase,
}: {
  playerPosition: [number, number, number];
  interactions: SceneInteraction[];
  placedItems: PlacedSceneItem[];
  showSpeechBubble: ShowSpeechBubble;
  getPhrase?: (key: string) => string;
}) {
  // Whether the player WAS inside each zone on the previous tick
  const wasInsideRef = useRef<Record<string, boolean>>({});
  // Time of the last hint, by interaction
  const lastHintAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const [px, , pz] = playerPosition;

    for (const interaction of interactions) {
      if (!interaction.hintDialogKeys) continue;

      const [ix, , iz] = interaction.position;
      const dx = px - ix;
      const dz = pz - iz;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const isInside = dist <= PROXIMITY_RADIUS;
      const wasInside = wasInsideRef.current[interaction.id] ?? false;

      // Only on entering (rising edge)
      if (isInside && !wasInside) {
        const now = Date.now();
        const lastAt = lastHintAtRef.current[interaction.id] ?? 0;

        if (now - lastAt >= HINT_COOLDOWN_MS) {
          const isOccupied = placedItems.some(
            (item) => item.interactionId === interaction.id,
          );
          const dialogKey = isOccupied
            ? interaction.hintDialogKeys.occupied
            : interaction.hintDialogKeys.empty;

          showSpeechBubble(getPhrase(dialogKey), { dialogKey });
          lastHintAtRef.current[interaction.id] = now;
        }
      }

      wasInsideRef.current[interaction.id] = isInside;
    }
  }, [playerPosition, interactions, placedItems, showSpeechBubble]);
}
