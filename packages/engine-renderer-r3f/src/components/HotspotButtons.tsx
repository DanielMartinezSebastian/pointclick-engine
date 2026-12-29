"use client";

import { useRef, useState, type CSSProperties, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { useDialogStore, useSceneStore, type GameSceneHotspot } from "@pointclick-engine/engine-core";
import { useFrame } from "../game";

import { useI18n } from "../hooks/useI18n";

/** Los botones de los hotspots, por id: `HotspotProjector` los coloca. */
export type HotspotElements = RefObject<Map<string, HTMLElement>>;

const point = new Vector3();

/** Dentro del Canvas: cada fotograma lleva cada botón sobre su hotspot. */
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
/** Fuera de la vista, pero no de un lector de pantalla ni del teclado. */
const UNSEEN: CSSProperties = { opacity: 0 };
const SPOKEN: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" };

/**
 * Jugar sin ratón: un botón de verdad por cada cosa que se puede tocar, sobre ella. Se recorren con Tab y se pulsan con Intro, y los lee
 * un lector de pantalla, igual que lo que se dice. Solo se ve el que tiene el foco, o todos con `reveal` (la tecla de «qué se puede
 * tocar»). No estorban al ratón.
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
