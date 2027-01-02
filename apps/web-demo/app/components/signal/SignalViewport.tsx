"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { GameRuntime } from "@pointclick-engine/engine-core";
import { GameViewport, useTouchMouseButtons, type GameViewportProps } from "@pointclick-engine/engine-renderer-r3f";
import type { GlitchSettings } from "./glitch";
import type { SignalRoom } from "./room";
import { SignalPass, type SignalView } from "./SignalPass";

const BOX: CSSProperties = { position: "absolute", inset: 0, overflow: "hidden", touchAction: "none" };

/** A game painted in four tones, with what it takes to look around: dragging moves the view, and the wheel or two fingers go closer. `children`, what the rooms have. */
export function SignalViewport({ runtime, room, settingsRef, viewRef, onZoom, children, ...rest }: {
  runtime: GameRuntime; room: SignalRoom; settingsRef: RefObject<GlitchSettings>; viewRef: RefObject<SignalView>; /** How many times bigger. */ onZoom: (times: number) => void; children: ReactNode;
} & Omit<GameViewportProps, "runtime" | "children" | "canvasChildren">) {
  const box = useRef<HTMLDivElement>(null), pull = (dx: number, dy: number) => { const { drag } = viewRef.current; viewRef.current.drag = [drag[0] + dx, drag[1] + dy]; };
  useTouchMouseButtons(box, { mouse: true, onDrag: pull, onPinch: ({ scale, dx, dy }) => { onZoom(scale); pull(dx, dy); } });
  useEffect(() => { const here = box.current; if (!here) return; const wheel = (e: WheelEvent) => { e.preventDefault(); onZoom(Math.exp(-e.deltaY * 0.0012)); }; here.addEventListener("wheel", wheel, { passive: false }); return () => here.removeEventListener("wheel", wheel); }, [onZoom]);
  return <div ref={box} style={BOX}><GameViewport layout="container" dpr={window.devicePixelRatio} lightingQuality="medium" curtainColor="#090909" {...rest} runtime={runtime} canvasChildren={<SignalPass room={room} settingsRef={settingsRef} viewRef={viewRef} />}>{children}</GameViewport></div>;
}
