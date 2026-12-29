import { useRef, useState } from "react";
import { hasKeyboard, useEffect, useGameScope } from "../game";
import { navigateChoices } from "./dialogueLogic";

/** Lo que tarda en poder elegirse: quien va pasando frases con la misma tecla no debe contestar sin querer. */
const READY_MS = 300;

/**
 * Las opciones de una conversación con el teclado, para quien pinta las suyas (`dialogueChoices`): flechas o W y S cambian la señalada, Enter,
 * Espacio o E la eligen, y 1-9 eligen directamente. Devuelve la posición señalada y cómo señalar otra, para el ratón. Escucha en
 * `window`: con el diálogo activo, el foco puede haber quedado en cualquier sitio. `enabled: false` la calla, por ejemplo con un menú delante.
 */
export function useChoiceKeys(
  choices: readonly { index: number }[], onChoose: (index: number) => void, { enabled = true }: { enabled?: boolean } = {},
): [number, (position: number) => void] {
  // Otras opciones: se empieza por la primera.
  const key = choices.map(({ index }) => index).join(), [active, setActive] = useState({ key, position: 0 });
  const scope = useGameScope(), current = active.key === key ? Math.max(0, Math.min(active.position, choices.length - 1)) : 0;
  const latest = useRef({ key, choices, current, onChoose });
  latest.current = { key, choices, current, onChoose };
  const point = useRef((position: number) => setActive({ key: latest.current.key, position })).current;
  const since = useRef(0);
  useEffect(() => { since.current = performance.now(); }, [key]);
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !hasKeyboard(scope)) return;
      const { choices: list, current: from, onChoose: choose } = latest.current, action = navigateChoices(e.key, from, list.length);
      if (action.kind === "none") return;
      e.preventDefault();
      if (action.kind === "focus") point(action.position);
      else if (!e.repeat && performance.now() - since.current > READY_MS) choose(list[action.position]!.index);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scope, enabled, point]);
  return [current, point];
}
