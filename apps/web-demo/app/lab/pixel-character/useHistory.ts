import { useCallback, useEffect, useRef, useState } from "react";

/** What is dragged, or a slider, is one thing to undo and not a hundred. */
const SAME_MS = 600, MOST = 200;
/** `keys`: what changed (`settings.outline`, `paint`…); none, how it came. `at`: when, in milliseconds. */
export interface LabStep { readonly keys: readonly string[]; readonly at: number; readonly name?: string }
interface Kept<A, B> extends LabStep { readonly value: readonly [A, B] }
const alike = (a: unknown, b: unknown) => a === b || (typeof a === "object" && typeof b === "object" && JSON.stringify(a) === JSON.stringify(b));
const differ = (a: object, b: object) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => !alike((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
const changes = ([settings, art]: readonly [object, object], [after, painted]: readonly [object, object]) => [...differ(settings, after).map((key) => `settings.${key}`), ...differ(art, painted).map((key) => (key === "layers" ? "paint" : key))];

export interface LabHistory {
  /** From how it came to the last thing that was done; those after `at` have been undone. */
  steps: readonly LabStep[]; at: number; undo: boolean; redo: boolean; go: (by: -1 | 1) => void;
  /** To any of them; `false`, there is no such step. */
  jump: (step: number) => boolean;
  /** To find it again; empty, without a name. */
  name: (step: number, name: string) => boolean;
  clear: () => void;
}
/** What has been done, step by step: the settings of the drawing and what is painted on it together. `stroke`: what is painted with the same name is one thing. */
export function useHistory<A extends object, B extends object>(settings: A, setSettings: (settings: A) => void, paint: B, setPaint: (paint: B) => void, stroke: { readonly current: string }): LabHistory {
  const [known, setKnown] = useState<{ steps: readonly Kept<A, B>[]; at: number }>(() => ({ steps: [{ keys: [], at: Date.now(), value: [settings, paint] }], at: 0 }));
  const now = useRef(known), last = useRef<readonly [A, B]>([settings, paint]), when = useRef(0), quiet = useRef(true), named = useRef("");
  const keep = useCallback((next: { steps: readonly Kept<A, B>[]; at: number }) => { now.current = next; setKnown(next); }, []);
  useEffect(() => {
    const [before, painted] = last.current; if (before === settings && painted === paint) return;
    const value = [settings, paint] as const, same = painted === paint ? Date.now() - when.current < SAME_MS : stroke.current !== "" && stroke.current === named.current, { steps, at } = now.current;
    named.current = painted === paint ? "" : stroke.current; last.current = value;
    if (quiet.current) { quiet.current = false; when.current = 0; keep({ at, steps: steps.map((step, i) => (i === at ? { ...step, value } : step)) }); return; }
    // It goes on with the last one; if that leaves everything as it was, there is nothing to undo.
    const from = same && at > 0 && !steps[at]!.name ? at - 1 : at, keys = changes(steps[from]!.value, value); when.current = Date.now();
    if (!keys.length && from === at) return;
    const past = [...steps.slice(0, from + 1), ...(keys.length ? [{ keys, at: when.current, value }] : [])];
    // How it came and those with a name are never forgotten.
    while (past.length > MOST) { const old = past.findIndex(({ name }, i) => i > 0 && !name); if (old < 0 || old === past.length - 1) break; past.splice(old, 1); }
    keep({ steps: past, at: past.length - 1 });
  }, [settings, paint, stroke, keep]);
  const jump = useCallback((step: number) => {
    const { steps } = now.current, to = steps[step]; if (!to) return false; named.current = ""; when.current = 0;
    last.current = to.value; keep({ steps, at: step }); setSettings(to.value[0]); setPaint(to.value[1]); return true;
  }, [setSettings, setPaint, keep]);
  const go = useCallback((by: -1 | 1) => { jump(now.current.at + by); }, [jump]);
  const name = useCallback((step: number, text: string) => {
    const { steps, at } = now.current; if (!steps[step]) return false;
    keep({ at, steps: steps.map(({ name: old, ...one }, i) => { const own = i === step ? text.trim() : old; return own ? { ...one, name: own } : one; }) }); return true;
  }, [keep]);
  /** Something else has been opened: there is no way back. */
  const clear = useCallback(() => { quiet.current = true; named.current = ""; keep({ steps: [{ keys: [], at: Date.now(), value: last.current }], at: 0 }); }, [keep]);
  return { steps: known.steps, at: known.at, undo: known.at > 0, redo: known.at < known.steps.length - 1, go, jump, name, clear };
}
