"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { entityKey, type EntityRef } from "../../editor-model/commands";
import { entities, type DocEntity, type EntityKind, type SceneDoc } from "../../editor-model/sceneDoc";
import type { Selection } from "../../editor-model/selection";
import styles from "./editor.module.css";

/** Nombre de cada grupo de la jerarquía, en el orden de `entities`. */
export const KIND_LABELS: Record<EntityKind, string> = {
  scene: "Escena", background: "Fondo", spawn: "Inicio", ground: "Suelo", wall: "Muros", plane: "Planos",
  interaction: "Dianas", transition: "Salidas", hotspot: "Hotspots", npc: "NPCs", item: "Ítems", overlay: "Capas",
  light: "Luces", particles: "Partículas", "shadow-wall": "Paredes de sombra", camera: "Cámara",
  "depth-scale": "Escala", atmosphere: "Atmósfera", lighting: "Iluminación", "player-light": "Linterna",
  "character-surface": "Superficie de David",
};
/** Lo que no se puede ocultar: sin ello no hay escena que pintar. */
const ALWAYS_VISIBLE = new Set<EntityKind>(["background", "spawn", "ground", "camera", "depth-scale", "lighting", "player-light", "character-surface"]);

/**
 * La jerarquía (21.06): las entidades del documento agrupadas por tipo, con búsqueda, ojo (ocultar en las vistas,
 * sin tocar el documento) y candado (no se selecciona ni se arrastra en las vistas). Clic selecciona, Mayús+clic
 * añade; con el foco en la lista, ↑/↓ cambian la selección.
 */
export function Outliner({ doc, globals = [], selection, hidden, locked, onSelect, onToggleHidden, onToggleLocked }: {
  doc: SceneDoc;
  /** Lo de toda la aventura (la linterna, la superficie de David): arriba, en su grupo. */
  globals?: DocEntity[];
  selection: Selection;
  hidden: ReadonlySet<string>;
  locked: ReadonlySet<string>;
  onSelect: (ref: EntityRef, additive: boolean) => void;
  onToggleHidden: (keys: string[]) => void;
  onToggleLocked: (keys: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...globals, ...entities(doc)].filter((e) => e.kind !== "scene" && (!q || e.id.toLowerCase().includes(q) || KIND_LABELS[e.kind].toLowerCase().includes(q)));
  }, [doc, globals, query]);
  const groups = useMemo(() => {
    const out = new Map<EntityKind, DocEntity[]>();
    for (const e of list) out.set(e.kind, [...(out.get(e.kind) ?? []), e]);
    return [...out];
  }, [list]);

  const activeIndex = list.findIndex((e) => entityKey(e) === selection.active);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).tagName === "INPUT") return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || list.length === 0) return;
    event.preventDefault();
    const next = list[Math.max(0, Math.min(list.length - 1, (activeIndex < 0 ? -step : activeIndex) + step))]!;
    onSelect(next, false);
    document.getElementById(`outliner-${entityKey(next)}`)?.focus();
  };

  return (
    <div className={styles.outliner} onKeyDown={onKeyDown}>
      <input type="search" className={styles.search} placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar en la jerarquía" />
      <div role="tree" aria-label="Jerarquía de la escena">
        {groups.map(([kind, items]) => {
          const keys = items.map(entityKey);
          const allHidden = keys.every((k) => hidden.has(k)), allLocked = keys.every((k) => locked.has(k));
          return (
            <div key={kind} role="group" aria-label={KIND_LABELS[kind]}>
              <div className={styles.groupRow}>
                {ALWAYS_VISIBLE.has(kind) ? <span className={styles.toggleSpacer} /> : (
                  <button type="button" className={styles.toggle} aria-pressed={!allHidden} title={allHidden ? "Mostrar el grupo" : "Ocultar el grupo"}
                    aria-label={`${allHidden ? "Mostrar" : "Ocultar"} ${KIND_LABELS[kind]}`} onClick={() => onToggleHidden(allHidden ? keys : keys.filter((k) => !hidden.has(k)))}>
                    {allHidden ? "◌" : "●"}
                  </button>
                )}
                <button type="button" className={styles.toggle} aria-pressed={allLocked} title={allLocked ? "Desbloquear el grupo" : "Bloquear el grupo"}
                  aria-label={`${allLocked ? "Desbloquear" : "Bloquear"} ${KIND_LABELS[kind]}`} onClick={() => onToggleLocked(allLocked ? keys : keys.filter((k) => !locked.has(k)))}>
                  {allLocked ? "🔒" : "🔓"}
                </button>
                <p className={styles.group}>{KIND_LABELS[kind]} <span>{items.length}</span></p>
              </div>
              {items.map((e) => {
                const key = entityKey(e);
                const selected = selection.keys.includes(key);
                const isHidden = hidden.has(key), isLocked = locked.has(key);
                return (
                  <div key={key} className={styles.entityRow} data-hidden={isHidden || undefined}>
                    {ALWAYS_VISIBLE.has(e.kind) ? <span className={styles.toggleSpacer} /> : (
                      <button type="button" className={styles.toggle} aria-pressed={!isHidden} title={isHidden ? "Mostrar" : "Ocultar"}
                        aria-label={`${isHidden ? "Mostrar" : "Ocultar"} ${e.id}`} data-testid={`eye-${key}`} onClick={() => onToggleHidden([key])}>
                        {isHidden ? "◌" : "●"}
                      </button>
                    )}
                    <button type="button" className={styles.toggle} aria-pressed={isLocked} title={isLocked ? "Desbloquear" : "Bloquear"}
                      aria-label={`${isLocked ? "Desbloquear" : "Bloquear"} ${e.id}`} data-testid={`lock-${key}`} onClick={() => onToggleLocked([key])}>
                      {isLocked ? "🔒" : "·"}
                    </button>
                    <button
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
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
