import { useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { createIdleScheduler } from "@pointclick-engine/engine-core/advanced";
import { toSpriteAnimation, type CharacterDefinition } from "./character";

/** El reloj del motor decide el gesto; React solo cambia de clip en cada transición. */
export function useIdleVariant(character: CharacterDefinition | undefined, active: boolean) {
  const scheduler = useMemo(() => createIdleScheduler(
    (character?.idleVariants ?? []).map(({ clip, weight }) => ({ weight, durationMs: clip.frames.length * 1000 / Math.max(1, clip.fps) })),
    character?.idlePause ?? [2000, 6000],
  ), [character]);
  const [selected, setSelected] = useState<{ scheduler: typeof scheduler; index: number | null } | null>(null);
  useFrame((_, delta) => {
    const index = scheduler.advance(delta * 1000, active);
    setSelected((previous) => previous?.scheduler === scheduler && previous.index === index ? previous : { scheduler, index });
  });
  const index = selected?.scheduler === scheduler ? selected.index : null;
  return useMemo(() => {
    const clip = index === null ? undefined : character?.idleVariants?.[index]?.clip;
    return active && clip ? { ...toSpriteAnimation(clip), loop: false } : null;
  }, [character, index, active]);
}
