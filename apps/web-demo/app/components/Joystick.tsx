"use client";
import "@pointclick-engine/engine-ui/styles.css";
import { useEffect, type CSSProperties } from "react";
import { clickScene, TOUCH_SCREEN, useMediaQuery } from "@pointclick-engine/engine-renderer-r3f";
import { GameStick } from "@pointclick-engine/engine-ui";
import { useMobileInputStore } from "../store/mobileInputStore";
import FloatingJoystick from "./FloatingJoystick";

/** The colours of the stick (`engine-ui` takes them from the variables of its menus). */
const LOOK = { position: "fixed", inset: 0, zIndex: 100, pointerEvents: "none", "--menu-panel": "#0a1d2d", "--menu-line": "#8ce3ff", "--menu-bg": "#0a1d2d", "--menu-accent": "#e8f7ff" } as CSSProperties;
const walk = (to: [number, number] | null) => { const { setAxes, deactivate } = useMobileInputStore.getState(); if (to) setAxes(...to); else deactivate(); };

/**
 * The joystick of these demos on a touch screen: the fixed one of the engine and, with a long press on the game, another one under the finger. Touching
 * the fixed one without moving it is touching what is underneath.
 */
export default function Joystick() {
  const touch = useMediaQuery(TOUCH_SCREEN);
  useEffect(() => () => useMobileInputStore.getState().deactivate(), []);
  if (!touch) return null;
  return <>
    <FloatingJoystick />
    <div style={LOOK}><div style={{ pointerEvents: "auto" }}><GameStick label="Joystick" onMove={walk} onTap={clickScene} /></div></div>
  </>;
}
