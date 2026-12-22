"use client";

import { useMemo, type KeyboardEvent } from "react";
import { entityKey, type EntityRef } from "../../editor-model/commands";
import { entities, type DocEntity, type EntityKind, type SceneDoc } from "../../editor-model/sceneDoc";
import type { Selection } from "../../editor-model/selection";
import styles from "./editor.module.css";

/** Nombre de cada grupo de la jerarquía, en el orden de `entities`. */
export const KIND_LABELS: Record<EntityKind, string> = {
  scene: "Escena", background: "Fondo", spawn: "Inicio", ground: "Suelo", wall: "Muros", plane: "Planos",
  interaction: "Dianas", transition: "Salidas", hotspot: "Hotspots", npc: "NPCs", item: "Ítems", overlay: "Capas",
  light: "Luces", particles: "Partículas", "shadow-wall": "Paredes de sombra", camera: "Cámara",
  "depth-scale": "Escala", atmosphere: "Atmósfera",
};

/**
 * La jerarquía (21.05; búsqueda, visibilidad y bloqueo en la 21.06): las entidades del documento agrupadas por
 * tipo. Clic selecciona, Mayús+clic añade; con el foco en la lista, ↑/↓ cambian la selección.
 */
export function Outliner({ doc, selection, onSelect }: {
  doc: SceneDoc;
  selection: Selection;
  onSelect: (ref: EntityRef, additive: boolean) => void;
}) {
  const list = useMemo(() => entities(doc).filter((e) => e.kind !== "scene"), [doc]);
  const groups = useMemo(() => {
    const out = new Map<EntityKind, DocEntity[]>();
    for (const e of list) out.set(e.kind, [...(out.get(e.kind) ?? []), e]);
    return [...out];
  }, [list]);

  const activeIndex = list.findIndex((e) => entityKey(e) === selection.active);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || list.length === 0) return;
    event.preventDefault();
    const next = list[Math.max(0, Math.min(list.length - 1, (activeIndex < 0 ? -step : activeIndex) + step))];
    onSelect(next, false);
    document.getElementById(`outliner-${entityKey(next)}`)?.focus();
  };

  return (
    <div className={styles.outliner} role="tree" aria-label="Jerarquía de la escena" onKeyDown={onKeyDown}>
      {groups.map(([kind, items]) => (
        <div key={kind} role="group" aria-label={KIND_LABELS[kind]}>
          <p className={styles.group}>{KIND_LABELS[kind]} <span>{items.length}</span></p>
          {items.map((e) => {
            const key = entityKey(e);
            const selected = selection.keys.includes(key);
            return (
              <button
                key={key}
                id={`outliner-${key}`}
                type="button"
                role="treeitem"
                aria-selected={selected}
                tabIndex={key === selection.active || (activeIndex < 0 && e === list[0]) ? 0 : -1}
                className={key === selection.active ? styles.rowActive : selected ? styles.rowSelected : styles.row}
                onClick={(event) => onSelect(e, event.shiftKey)}
                data-testid={`outliner-${key}`}
              >
                <span>{e.id}</span>
                {e.parent !== doc.id && <small>en {e.parent}</small>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
