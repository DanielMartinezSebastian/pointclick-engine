"use client";

import { useRef, useState, type CSSProperties, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { useDialogStore, useSceneStore, type GameSceneHotspot } from "@pointclick-engine/engine-core";
import { useFrame } from "../game";

import { useI18n } from "../hooks/useI18n";

/** The buttons of the hotspots, by id: `HotspotProjector` places them. */
export type HotspotElements = RefObject<Map<string, HTMLElement>>;

const point = new Vector3();

/** Inside the Canvas: on every frame it takes each button over its hotspot. */
export function HotspotProjector({ elements, hotspots }: { elements: HotspotElements; hotspots: readonly GameSceneHotspot[] }) {
  const { camera, size } = useThree();
  useFrame(() => {
    for (const { id, position } of hotspots) {
      const element = elements.current.get(id);
      if (!element) continue;
      point.set(...position).project(camera);
      element.style.left = `${((point.x + 1) / 2) * size.width}px`;
      element.style.top = `${((1 - point.y) / 2) * size.height}px`;
    }
  });
  return null;
}

const LABEL: CSSProperties = {
  position: "absolute", transform: "translate(-50%, -50%)", maxWidth: "40%", padding: "4px 10px", border: "2px solid #ffc45f", borderRadius: 6,
  background: "rgba(16, 24, 38, 0.92)", color: "#fff", font: "inherit", whiteSpace: "nowrap", pointerEvents: "none",
};
/** Out of sight, but not for a screen reader or the keyboard. */
const UNSEEN: CSSProperties = { opacity: 0 };
const SPOKEN: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" };

/**
 * Playing without a mouse: a real button for each thing that can be touched, over it. Tab goes through them and Enter presses them, and a screen
 * reader reads them, like whatever is said. Only the focused one is seen, or all of them with `reveal` (the key for "what can be touched"). They do
 * not get in the way of the mouse.
 */
export function HotspotButtons({ hotspots, elements, reveal, disabled, onActivate }: {
  hotspots: readonly GameSceneHotspot[]; elements: HotspotElements; reveal: boolean; disabled: boolean;
  onActivate: (hotspot: GameSceneHotspot, screenPosition: { x: number; y: number }) => void;
}) {
  const { t } = useI18n(), [focused, setFocused] = useState<string | null>(null), root = useRef<HTMLDivElement>(null);
  const said = useDialogStore((s) => (s.visible ? s.text : "")), speaker = useDialogStore((s) => s.speaker);
  const name = useSceneStore((s) => s.scene.npcs?.find((npc) => npc.id === speaker)?.name);
  return (
    <div ref={root} data-hotspot-buttons="" style={{ position: "absolute", inset: 0, zIndex: 2, overflow: "hidden", pointerEvents: "none" }}>
      {hotspots.map((hotspot) => (
        <button
          key={hotspot.id} type="button" disabled={disabled} data-hotspot={hotspot.id}
          ref={(element) => { if (element) elements.current.set(hotspot.id, element); else elements.current.delete(hotspot.id); }}
          style={reveal || (focused === hotspot.id && !disabled) ? LABEL : { ...LABEL, ...UNSEEN }}
          onFocus={() => setFocused(hotspot.id)} onBlur={() => setFocused(null)}
          onClick={(e) => { const box = e.currentTarget.getBoundingClientRect(); onActivate(hotspot, { x: box.x + box.width / 2, y: box.y + box.height / 2 }); }}
        >{t(hotspot.label)}</button>
      ))}
      <div role="status" aria-live="polite" style={SPOKEN}>{said && name ? `${t(name)}: ${said}` : said}</div>
    </div>
  );
}
