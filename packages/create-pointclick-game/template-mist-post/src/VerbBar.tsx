// The eight verbs, for whoever prefers them. Pick one and then a thing; "use" and "give" take an item in between.
import { useEffect } from "react";
import { useVerbStore } from "@pointclick-engine/engine-core";
import type { VerbMenuProps } from "@pointclick-engine/engine-renderer-r3f";
import { ART } from "./game/content";
import { EIGHT_VERBS } from "./game/eightVerbs";
import { text } from "./game/texts";

/** A click without a verb, in place of the engine's menu: it looks at things and goes through doors, which have nothing to look at. */
export function PlainClick({ verbs, onSelect }: VerbMenuProps) {
  // Once, on appearing: the engine takes it away as soon as there is an answer.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => onSelect(verbs[0]), []);
  return null;
}

export function VerbBar({ language }: { language: string }) {
  const chosen = useVerbStore((s) => s.selected), select = useVerbStore((s) => s.select);
  return (
    <div className="verbs" role="toolbar" aria-label={text("ui.verbs", language)}>
      {EIGHT_VERBS.map(({ id }) => (
        <button key={id} type="button" aria-pressed={chosen === id} onClick={() => select(chosen === id ? null : id)}>
          <img alt="" src={`${ART}ui/verb-${id}.webp`} /><span>{text(`verb.${id}`, language)}</span>
        </button>
      ))}
    </div>
  );
}
