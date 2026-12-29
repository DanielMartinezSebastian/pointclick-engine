"use client";

import { useRef } from "react";
import { useEffect } from "../game";

import { useChoiceKeys } from "../hooks/useChoiceKeys";

export interface DialogueChoicesProps {
  choices: Array<{ index: number; text: string }>;
  onChoose(index: number): void;
}

/**
 * Lista de opciones por defecto: HTML sin estilos de la demo, `role="listbox"`.
 * El teclado es el de `useChoiceKeys`.
 */
export function DialogueChoices({ choices, onChoose }: DialogueChoicesProps) {
  const [current, setActive] = useChoiceKeys(choices, onChoose);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.focus();
  }, []);

  if (choices.length === 0) return null;

  return (
    <div
      ref={listRef}
      role="listbox"
      tabIndex={0}
      aria-label="dialogue"
      aria-activedescendant={`dialogue-choice-${choices[current]!.index}`}
      style={{
        // Al pie de su visor, no de la página.
        position: "absolute",
        left: "50%",
        bottom: 24,
        transform: "translateX(-50%)",
        width: "min(560px, calc(100% - 32px))",
        zIndex: 400,
        display: "flex",
        flexDirection: "column",
        background: "#101826",
        border: "1px solid #3a4f75",
        borderRadius: 6,
        padding: 4,
        outline: "none",
      }}
    >
      {choices.map((choice, position) => (
        <div
          key={choice.index}
          id={`dialogue-choice-${choice.index}`}
          role="option"
          aria-selected={position === current}
          data-choice-index={choice.index}
          onClick={() => onChoose(choice.index)}
          onPointerEnter={() => setActive(position)}
          style={{
            padding: "8px 12px",
            cursor: "pointer",
            color: "#e8f1ff",
            borderRadius: 4,
            background: position === current ? "#22324f" : "transparent",
          }}
        >
          {position < 9 ? `${position + 1}. ` : ""}
          {choice.text}
        </div>
      ))}
    </div>
  );
}
