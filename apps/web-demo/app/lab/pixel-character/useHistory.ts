import { useCallback, useEffect, useRef, useState } from "react";

/** What is dragged, or a slider, is one thing to undo and not a hundred. */
const SAME_MS = 600, MOST = 200;
/** Undoing, for the settings of the drawing and what is painted on it together. `stroke`: what is painted with the same name is one thing. */
export function useHistory<A extends object, B extends object>(settings: A, setSettings: (settings: A) => void, paint: B, setPaint: (paint: B) => void, stroke: { readonly current: string }): { undo: boolean; redo: boolean; go: (by: -1 | 1) => void; clear: () => void } {
  const past = useRef<[A, B][]>([]), future = useRef<[A, B][]>([]), last = useRef<[A, B]>([settings, paint]), at = useRef(0), quiet = useRef(true), named = useRef(""), [can, setCan] = useState({ undo: false, redo: false });
  const tell = useCallback(() => setCan((now) => { const undo = past.current.length > 0, redo = future.current.length > 0; return now.undo === undo && now.redo === redo ? now : { undo, redo }; }), []);
  useEffect(() => {
    const [before, painted] = last.current; if (before === settings && painted === paint) return; const same = painted === paint ? Date.now() - at.current < SAME_MS : stroke.current !== "" && stroke.current === named.current; named.current = painted === paint ? "" : stroke.current;
    if (!quiet.current) { if (!same) { past.current.push(last.current); if (past.current.length > MOST) past.current.shift(); } future.current = []; }
    last.current = [settings, paint]; at.current = quiet.current ? 0 : Date.now(); quiet.current = false; tell();
  }, [settings, paint, stroke, tell]);
  const go = useCallback((by: -1 | 1) => { named.current = ""; const [from, to] = by < 0 ? [past, future] : [future, past], next = from.current.pop(); if (!next) return; to.current.push(last.current); quiet.current = next[0] !== last.current[0] || next[1] !== last.current[1]; setSettings(next[0]); setPaint(next[1]); tell(); }, [setSettings, setPaint, tell]);
  /** Something else has been opened: there is no way back. */
  const clear = useCallback(() => { past.current = []; future.current = []; quiet.current = true; tell(); }, [tell]);
  return { ...can, go, clear };
}
