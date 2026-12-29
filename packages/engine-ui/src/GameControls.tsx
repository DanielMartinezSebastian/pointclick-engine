"use client";
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from "react";

/** 12 x 12 drawings, as rectangles [x, y, width, height]. */
const ICONS = {
  menu: [[1, 2, 10, 2], [1, 5, 10, 2], [1, 8, 10, 2]],
  names: [[3, 1, 6, 2], [2, 2, 2, 2], [8, 2, 2, 3], [6, 5, 3, 1], [5, 6, 2, 2], [5, 9, 2, 2]],
  sound: [[1, 4, 2, 4], [3, 3, 1, 6], [4, 2, 1, 8], [5, 1, 1, 10], [7, 4, 1, 4], [9, 2, 1, 8]],
  muted: [[1, 4, 2, 4], [3, 3, 1, 6], [4, 2, 1, 8], [5, 1, 1, 10], [7, 4, 1, 1], [8, 5, 2, 2], [10, 4, 1, 1], [7, 7, 1, 1], [10, 7, 1, 1]],
  full: [[1, 1, 4, 2], [1, 3, 2, 2], [7, 1, 4, 2], [9, 3, 2, 2], [1, 9, 4, 2], [1, 7, 2, 2], [7, 9, 4, 2], [9, 7, 2, 2]],
  window: [[4, 1, 1, 4], [1, 4, 3, 1], [7, 1, 1, 4], [8, 4, 3, 1], [4, 7, 1, 4], [1, 7, 3, 1], [7, 7, 1, 4], [8, 7, 3, 1]],
} as const;
export type ControlIcon = keyof typeof ICONS;

export interface GameButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "title"> {
  icon: ControlIcon;
  label: string;
  /** For occasional use: smaller, and above the others. */
  minor?: boolean;
}

/** A button over the game, with its drawing. It wears the button of the menus (`--menu-button`). */
export function GameButton({ icon, label, minor, ...rest }: GameButtonProps) {
  return (
    // It does not keep the focus of the mouse: the space bar or Enter must not press it again while playing.
    <button type="button" onMouseDown={(e) => e.preventDefault()} {...rest} className="pce-controls-button" data-minor={minor || undefined} aria-label={label} title={label}>
      <svg viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">{ICONS[icon].map(([x, y, width, height], i) => <rect key={i} x={x} y={y} width={width} height={height} />)}</svg>
    </button>
  );
}

/** How far the stick goes from its middle (CSS px), how much of that counts as still, and how a tap that does not move it is told apart. */
const REACH = 34, DEAD = 0.18, STILL_PX = 10, HOLD_MS = 400;

/** What the stick says for a finger so far from its middle: from -1 to 1 each way, right and down. */
export function stickAt(dx: number, dy: number): [number, number] {
  const far = Math.hypot(dx, dy) / REACH, k = 1 / (REACH * Math.max(1, far));
  return far < DEAD ? [0, 0] : [dx * k, dy * k];
}

export interface GameStickProps {
  label: string;
  /** From -1 to 1 each way: right, and towards the camera. `null` on release. */
  onMove: (to: [number, number] | null) => void;
  /** It was touched without being moved: what is underneath, in client coordinates, is what was meant (`clickScene`). `held`: for a while. */
  onTap?: (x: number, y: number, held: boolean) => void;
}

/** A stick for the thumb, at the bottom right. Only its circle answers: it covers nothing around it. */
export function GameStick({ label, onMove, onTap }: GameStickProps) {
  const press = useRef<{ id: number; x: number; y: number; at: number; still: boolean } | null>(null), [thumb, setThumb] = useState<[number, number] | null>(null);
  // If it goes away while it is held (a conversation begins), nobody keeps walking.
  const move = useRef(onMove);
  useEffect(() => { move.current = onMove; }, [onMove]);
  useEffect(() => () => { if (press.current) move.current(null); }, []);
  const release = (e: PointerEvent<HTMLElement>) => {
    const was = press.current;
    if (was?.id !== e.pointerId) return;
    press.current = null; setThumb(null); onMove(null);
    if (was.still && e.type === "pointerup") onTap?.(was.x, was.y, e.timeStamp - was.at >= HOLD_MS);
  };
  return (
    <div className="pce-controls-stick" role="group" aria-label={label} data-on={thumb ? "" : undefined}
      onPointerDown={(e) => { if (press.current) return; press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, still: true }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        const now = press.current;
        if (now?.id !== e.pointerId || (now.still && Math.hypot(e.clientX - now.x, e.clientY - now.y) <= STILL_PX)) return;
        now.still = false;
        const box = e.currentTarget.getBoundingClientRect(), to = stickAt(e.clientX - box.x - box.width / 2, e.clientY - box.y - box.height / 2);
        setThumb(to); onMove(to);
      }}
      onPointerUp={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}>
      <i style={thumb ? { transform: `translate(${thumb[0] * REACH}px, ${thumb[1] * REACH}px)` } : undefined} />
    </div>
  );
}

/**
 * The controls of a phone, where the thumbs are: the buttons at the bottom left, with the occasional ones (`minor`) smaller and above, and the stick
 * at the bottom right. Between them the game can still be touched. Show it with `useMediaQuery(TOUCH_SCREEN)`.
 */
export function PhoneControls({ label, children, stick }: { label: string; /** `GameButton`s. */ children: ReactNode; stick?: GameStickProps }) {
  return <>
    <div className="pce-controls-thumb" role="toolbar" aria-label={label}>{children}</div>
    {stick && <GameStick {...stick} />}
  </>;
}
