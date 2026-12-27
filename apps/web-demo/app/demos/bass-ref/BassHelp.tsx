"use client";
import { useEffect, useRef, useState } from "react";
import { useDialogStore, useDialogueStore, useInputLockStore, usePauseStore } from "@pointclick-engine/engine-core";
import { useMobileInputStore } from "../../store/mobileInputStore";
import { BASIC_HELP, doneHelp, loadBassHelp, useBassHelp, type HelpId } from "./helpTips";
import { useStrings } from "./lang";
import { BassLabel } from "./BassLabel";
import { useBassGestures } from "./bassUi";
import own from "./bassRef.module.css";

/** Entre un aviso básico y el siguiente, y lo que aguanta uno al que no se hace caso (ms). */
const PAUSE_MS = 2500, STAY_MS = 14_000;

/**
 * Avisos de ayuda del móvil, de uno en uno y con la letra del juego. Los básicos salen cuando quien juega tiene el
 * control y nadie habla; cada uno se va al hacer lo que cuenta, con su X o al rato, y no vuelve.
 */
export function BassHelp({ top }: { /** Lo que ocupa arriba la barra de objetos abierta, en px. */ top: number }) {
  const { seen, offered } = useBassHelp(), t = useStrings();
  const { leftAt, rightAt, menuOpen, held, magnifier, items } = useBassGestures();
  const stick = useMobileInputStore((s) => s.active);
  const locked = useInputLockStore((s) => s.inputLocked), talking = useDialogStore((s) => s.visible), choosing = useDialogueStore((s) => s.activeDialogueId !== null);
  const paused = usePauseStore((s) => s.paused);
  /** El aviso básico al que ya le toca salir. */
  const [ready, setReady] = useState<HelpId>();
  useEffect(loadBassHelp, []);

  // Hacerlo cuenta como sabido, haya salido el aviso o no.
  useEffect(() => { if (leftAt > 0) doneHelp("touch"); }, [leftAt]);
  useEffect(() => { if (rightAt > 0) doneHelp("use"); }, [rightAt]);
  useEffect(() => { if (stick) doneHelp("stick"); }, [stick]);
  useEffect(() => { if (magnifier) doneHelp("names"); }, [magnifier]);

  const free = !locked && !talking && !choosing;
  const basic = BASIC_HELP.find((id) => !seen.has(id));
  const wanted: HelpId | undefined = offered ?? (held && free ? "held" : menuOpen && items > 0 && !locked ? "bag" : undefined);
  const shown = paused ? undefined : wanted && !seen.has(wanted) ? wanted : !wanted && free && ready === basic ? basic : undefined;

  // Un respiro antes de cada aviso básico.
  useEffect(() => {
    const timer = setTimeout(() => setReady(basic), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [basic]);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => doneHelp(shown), STAY_MS);
    return () => clearTimeout(timer);
  }, [shown]);
  // Los de ocasión se dan por vistos al acabar la ocasión (la pausa solo los esconde).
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
