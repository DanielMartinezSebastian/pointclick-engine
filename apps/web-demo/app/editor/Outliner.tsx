"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { entityKey, type EntityRef } from "../../editor-model/commands";
import { entities, type DocEntity, type EntityKind, type SceneDoc } from "../../editor-model/sceneDoc";
import type { Selection } from "../../editor-model/selection";
import { TEMPLATES } from "../../editor-model/templates";
import { Icon } from "./icons";
import styles from "./editor.module.css";

/** Name of each group of the hierarchy, in the order of `entities`. */
export const KIND_LABELS: Record<EntityKind, string> = {
  scene: "Escena", background: "Fondo", spawn: "Inicio", ground: "Suelo", wall: "Muros", plane: "Planos",
  interaction: "Dianas", transition: "Salidas", hotspot: "Hotspots", npc: "NPCs", item: "Ítems", overlay: "Capas",
  light: "Luces", particles: "Partículas", "shadow-wall": "Paredes de sombra", camera: "Cámara",
  "depth-scale": "Escala", atmosphere: "Atmósfera", lighting: "Iluminación", "player-light": "Linterna",
  "character-surface": "Superficie de David",
};
/** What is reordered by dragging (the lists whose order matters or shows). */
const REORDERABLE = new Set<EntityKind>(["plane", "overlay", "light", "particles", "hotspot", "transition", "npc", "item", "shadow-wall"]);
/** What cannot be hidden or deleted: without it there is no scene to paint. */
export const ALWAYS_VISIBLE = new Set<EntityKind>(["background", "spawn", "ground", "camera", "depth-scale", "lighting", "player-light", "character-surface"]);

export interface OutlinerActions {
  onAdd: (templateId: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  /** Taking `ref` to the place of `target` (the same type): the order of planes and layers is that of painting. */
  onReorder: (ref: EntityRef, target: EntityRef) => void;
  /** Why the selection cannot be deleted (it has logic, it is fixed…), or `null` if it can. */
  deleteBlocked: string | null;
  canDuplicate: boolean;
}

/**
 * The hierarchy: the entities by type, with a search, an eye (hide in the views, without touching the document) and a padlock (it cannot be selected
 * or dragged in the views), like the layers of Photoshop or the hierarchy of Unity. A header with "Add", duplicate and delete; right click, a context
 * menu. Click selects, Shift+click adds; with the focus on the list, ↑/↓ change the selection.
 */
export function Outliner({ doc, globals = [], selection, hidden, locked, onSelect, onToggleHidden, onToggleLocked, actions }: {
  doc: SceneDoc;
  /** What belongs to the whole adventure (the flashlight, David's surface): at the top, in its group. */
  globals?: DocEntity[];
  selection: Selection;
  hidden: ReadonlySet<string>;
  locked: ReadonlySet<string>;
  onSelect: (ref: EntityRef, additive: boolean) => void;
  onToggleHidden: (keys: string[]) => void;
  onToggleLocked: (keys: string[]) => void;
  actions: OutlinerActions;
}) {
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; key: string } | null>(null);
  const [dragging, setDragging] = useState<DocEntity | null>(null);
  const [dropKey, setDropKey] = useState<string | null>(null);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...globals, ...entities(doc)].filter((e) => e.kind !== "scene" && (!q || e.id.toLowerCase().includes(q) || KIND_LABELS[e.kind].toLowerCase().includes(q)));
  }, [doc, globals, query]);
  const groups = useMemo(() => {
    const out = new Map<EntityKind, DocEntity[]>();
    for (const e of list) out.set(e.kind, [...(out.get(e.kind) ?? []), e]);
    return [...out];
  }, [list]);
  useEffect(() => {
    if (!menu && !adding) return;
    const close = () => { setMenu(null); setAdding(false); };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [menu, adding]);

  const activeIndex = list.findIndex((e) => entityKey(e) === selection.active);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).tagName === "INPUT") return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || list.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const next = list[Math.max(0, Math.min(list.length - 1, (activeIndex < 0 ? -step : activeIndex) + step))]!;
    onSelect(next, false);
    document.getElementById(`outliner-${entityKey(next)}`)?.focus();
  };
  const templateGroups = [...new Set(TEMPLATES.map((t) => t.group))];
  const stop = { onPointerDown: (e: { stopPropagation: () => void }) => e.stopPropagation() };

  return (
    <div className={styles.outliner} onKeyDown={onKeyDown}>
      <div className={styles.outlinerBar}>
        <div className={styles.addWrap} {...stop}>
          <button type="button" className={styles.iconButton} onClick={() => setAdding((on) => !on)} aria-expanded={adding}
            aria-label="Añadir elemento" title="Añadir elemento" data-testid="outliner-add">
            <Icon name="plus" />
          </button>
          {adding && (
            <div className={styles.dropdown} role="menu" data-testid="add-menu">
              {templateGroups.map((group) => (
                <div key={group} role="group" aria-label={group}>
                  <p className={styles.dropdownTitle}>{group}</p>
                  {TEMPLATES.filter((t) => t.group === group).map((t) => (
                    <button key={t.id} type="button" role="menuitem" data-testid={`add-${t.id}`}
                      onClick={() => { actions.onAdd(t.id); setAdding(false); }}>{t.label}</button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <button type="button" className={styles.iconButton} onClick={actions.onDuplicate} disabled={!actions.canDuplicate}
          aria-label="Duplicar la selección" title="Duplicar la selección (Ctrl+D)" data-testid="outliner-duplicate">
          <Icon name="duplicate" />
        </button>
        <button type="button" className={styles.iconButton} onClick={actions.onDelete} disabled={actions.deleteBlocked !== null}
          aria-label="Borrar la selección" title={actions.deleteBlocked ?? "Borrar la selección (Supr)"} data-testid="outliner-delete">
          <Icon name="trash" />
        </button>
        <input type="search" className={styles.search} placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar en la jerarquía" />
      </div>
      {selection.keys.length > 1 && <p className={styles.hint} style={{ margin: "4px 10px" }}>{selection.keys.length} seleccionados</p>}
      <div role="tree" aria-label="Jerarquía de la escena" aria-multiselectable="true">
        {groups.map(([kind, items]) => {
          const keys = items.map(entityKey);
          const allHidden = keys.every((k) => hidden.has(k)), allLocked = keys.every((k) => locked.has(k));
          return (
            <div key={kind} role="group" aria-label={KIND_LABELS[kind]}>
              <div className={styles.groupRow}>
                {ALWAYS_VISIBLE.has(kind) ? <span className={styles.toggleSpacer} /> : (
                  <button type="button" className={styles.toggle} aria-pressed={!allHidden} title={allHidden ? "Mostrar el grupo" : "Ocultar el grupo"}
                    aria-label={`${allHidden ? "Mostrar" : "Ocultar"} ${KIND_LABELS[kind]}`} onClick={() => onToggleHidden(allHidden ? keys : keys.filter((k) => !hidden.has(k)))}>
                    <Icon name={allHidden ? "eyeOff" : "eye"} size={14} />
                  </button>
                )}
                <button type="button" className={styles.toggle} aria-pressed={allLocked} title={allLocked ? "Desbloquear el grupo" : "Bloquear el grupo"}
                  aria-label={`${allLocked ? "Desbloquear" : "Bloquear"} ${KIND_LABELS[kind]}`} onClick={() => onToggleLocked(allLocked ? keys : keys.filter((k) => !locked.has(k)))}>
                  <Icon name={allLocked ? "lock" : "unlock"} size={14} />
                </button>
                <p className={styles.group}>{KIND_LABELS[kind]} <span>{items.length}</span></p>
              </div>
              {items.map((e) => {
                const key = entityKey(e);
                const selected = selection.keys.includes(key);
                const isHidden = hidden.has(key), isLocked = locked.has(key);
                return (
                  <div key={key} className={styles.entityRow} data-hidden={isHidden || undefined} data-drop={dropKey === key || undefined}
                    draggable={REORDERABLE.has(e.kind)}
                    onDragStart={(event) => { setDragging(e); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", key); }}
                    onDragEnd={() => { setDragging(null); setDropKey(null); }}
                    onDragOver={(event) => { if (dragging && dragging.kind === e.kind && dragging.id !== e.id) { event.preventDefault(); setDropKey(key); } }}
                    onDragLeave={() => setDropKey((k) => (k === key ? null : k))}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (dragging && dragging.kind === e.kind && dragging.id !== e.id) actions.onReorder(dragging, e);
                      setDragging(null); setDropKey(null);
                    }}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      if (!selected) onSelect(e, false);
                      setMenu({ x: event.clientX, y: event.clientY, key });
                    }}>
                    {ALWAYS_VISIBLE.has(e.kind) ? <span className={styles.toggleSpacer} /> : (
                      <button type="button" className={styles.toggle} aria-pressed={!isHidden} title={isHidden ? "Mostrar" : "Ocultar"}
                        aria-label={`${isHidden ? "Mostrar" : "Ocultar"} ${e.id}`} data-testid={`eye-${key}`} onClick={() => onToggleHidden([key])}>
                        <Icon name={isHidden ? "eyeOff" : "eye"} size={14} />
                      </button>
                    )}
                    <button type="button" className={styles.toggle} aria-pressed={isLocked} title={isLocked ? "Desbloquear" : "Bloquear"}
                      aria-label={`${isLocked ? "Desbloquear" : "Bloquear"} ${e.id}`} data-testid={`lock-${key}`} onClick={() => onToggleLocked([key])}>
                      <Icon name={isLocked ? "lock" : "unlock"} size={14} style={{ opacity: isLocked ? 1 : 0.35 }} />
                    </button>
                    <button
                      id={`outliner-${key}`}
                      type="button"
                      role="treeitem"
                      aria-selected={selected}
                      tabIndex={key === selection.active || (activeIndex < 0 && e === list[0]) ? 0 : -1}
                      className={key === selection.active ? styles.rowActive : selected ? styles.rowSelected : styles.row}
                      onClick={(event) => onSelect(e, event.shiftKey || event.ctrlKey || event.metaKey)}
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
      {menu && (
        <div className={styles.contextMenu} style={{ left: menu.x, top: menu.y }} role="menu" {...stop} data-testid="context-menu">
          <button type="button" role="menuitem" disabled={!actions.canDuplicate} onClick={() => { actions.onDuplicate(); setMenu(null); }}>
            <Icon name="duplicate" /> Duplicar <kbd>Ctrl+D</kbd>
          </button>
          <button type="button" role="menuitem" disabled={actions.deleteBlocked !== null} title={actions.deleteBlocked ?? undefined}
            onClick={() => { actions.onDelete(); setMenu(null); }}>
            <Icon name="trash" /> Borrar <kbd>Supr</kbd>
          </button>
          <button type="button" role="menuitem" onClick={() => { onToggleHidden([menu.key]); setMenu(null); }}>
            <Icon name={hidden.has(menu.key) ? "eye" : "eyeOff"} /> {hidden.has(menu.key) ? "Mostrar" : "Ocultar"}
          </button>
          <button type="button" role="menuitem" onClick={() => { onToggleLocked([menu.key]); setMenu(null); }}>
            <Icon name={locked.has(menu.key) ? "unlock" : "lock"} /> {locked.has(menu.key) ? "Desbloquear" : "Bloquear"}
          </button>
        </div>
      )}
    </div>
  );
}
