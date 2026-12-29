"use client";
import { useEffect, useRef, useState } from "react";
import { useDialogStore, useDialogueStore, useInputLockStore, usePauseStore } from "@pointclick-engine/engine-core";
import { useMobileInputStore } from "../../store/mobileInputStore";
import { BASIC_HELP, doneHelp, loadBassHelp, useBassHelp, type HelpId } from "./helpTips";
import { useStrings } from "./lang";
import { BassLabel } from "./BassLabel";
import { useBassGestures } from "./bassUi";
import own from "./bassRef.module.css";

/** Between one basic tip and the next, and how long one that is ignored lasts (ms). */
const PAUSE_MS = 2500, STAY_MS = 14_000;

/**
 * Help tips on phones, one at a time and in the game's lettering. The basic ones come out when the player has control and nobody is speaking; each
 * one goes away on doing what it says, with its X or after a while, and does not come back.
 */
export function BassHelp({ top }: { /** What the open bar of objects takes up at the top, in px. */ top: number }) {
  const { seen, offered } = useBassHelp(), t = useStrings();
  const { leftAt, rightAt, menuOpen, held, magnifier, items } = useBassGestures();
  const stick = useMobileInputStore((s) => s.active);
  const locked = useInputLockStore((s) => s.inputLocked), talking = useDialogStore((s) => s.visible), choosing = useDialogueStore((s) => s.activeDialogueId !== null);
  const paused = usePauseStore((s) => s.paused);
  /** The basic tip whose turn has come. */
  const [ready, setReady] = useState<HelpId>();
  useEffect(loadBassHelp, []);

  // Doing it counts as known, whether the tip came out or not.
  useEffect(() => { if (leftAt > 0) doneHelp("touch"); }, [leftAt]);
  useEffect(() => { if (rightAt > 0) doneHelp("use"); }, [rightAt]);
  useEffect(() => { if (stick) doneHelp("stick"); }, [stick]);
  useEffect(() => { if (magnifier) doneHelp("names"); }, [magnifier]);

  const free = !locked && !talking && !choosing;
  const basic = BASIC_HELP.find((id) => !seen.has(id));
  const wanted: HelpId | undefined = offered ?? (held && free ? "held" : menuOpen && items > 0 && !locked ? "bag" : undefined);
  const shown = paused ? undefined : wanted && !seen.has(wanted) ? wanted : !wanted && free && ready === basic ? basic : undefined;

  // A breather before each basic tip.
  useEffect(() => {
    const timer = setTimeout(() => setReady(basic), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [basic]);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => doneHelp(shown), STAY_MS);
    return () => clearTimeout(timer);
  }, [shown]);
  // Those for an occasion count as seen when the occasion ends (the pause only hides them).
  const last = useRef<HelpId | undefined>(undefined);
  useEffect(() => {
    if (paused) return;
    const before = last.current;
    last.current = shown;
    if (before !== shown && before && !BASIC_HELP.some((id) => id === before)) doneHelp(before);
  }, [shown, paused]);

  if (!shown) return null;
  return (
    <div className={own.help} data-low={offered !== null || undefined} style={{ marginTop: top }} role="status" data-testid="bass-help" data-help={shown}>
      <BassLabel text={t.help[shown]} maxWidth={190} />
      <button type="button" aria-label={t.closeHelp} onClick={() => doneHelp(shown)} />
    </div>
  );
}
