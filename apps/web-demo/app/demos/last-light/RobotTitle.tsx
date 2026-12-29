"use client";
import { useEffect, useRef, useState } from "react";
import type { TitleRobotScene } from "./robot-title-scene";
import own from "./lastLight.module.css";

export default function RobotTitle({ still }: { still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<TitleRobotScene | null>(null);
  const motion = useRef(still), [ready, setReady] = useState(false);
  useEffect(() => { motion.current = still; scene.current?.setStill(still); }, [still]);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const abort = new AbortController(); let active = true;
    import("./robot-title-scene").then(({ createTitleRobot }) => active ? createTitleRobot(element, motion.current, abort.signal) : null).then((robot) => {
      if (!robot) return;
      if (!active) { robot.dispose(); return; }
      scene.current = robot; robot.setStill(motion.current); setReady(true);
    }).catch(() => { /* The rendered stand-in keeps the title usable without WebGL. */ });
    const lost = () => { if (active) { scene.current?.setStill(true); setReady(false); } };
    const restored = () => { if (active && scene.current) { scene.current.setStill(motion.current); setReady(true); } };
    element.addEventListener("webglcontextlost", lost); element.addEventListener("webglcontextrestored", restored);
    return () => {
      active = false; abort.abort();
      element.removeEventListener("webglcontextlost", lost); element.removeEventListener("webglcontextrestored", restored);
      scene.current?.dispose(); scene.current = null;
    };
  }, []);
  return <div className={own.titleRobot} data-ready={ready || undefined} aria-hidden="true"><div className={own.robotStandIn} /><canvas ref={canvas} width={192} height={192} data-testid="last-light-title-robot" /></div>;
}
