// Redraws a piece while it is being turned or made bigger with the mouse: as fast as it can, and no faster. Only the last place counts.
import type { PieceChange, Stage } from "./stage";

export function createSpinner(stage: Pick<Stage, "change" | "finish">) {
  let next: { id: string; change: PieceChange } | null = null, busy = false, over: string | null = null, touched = false;
  const run = async () => { if (busy) return; busy = true; while (next) { const { id, change } = next; next = null; await stage.change(id, change, true); } busy = false; if (over !== null) { const id = over; over = null; void stage.finish(id); } };
  return {
    turn(id: string, change: PieceChange): void { touched = true; next = { id, change }; void run(); },
    /** It is let go: it is drawn well. */
    end(id: string): void { if (!touched) return; touched = false; over = id; void run(); },
  };
}
