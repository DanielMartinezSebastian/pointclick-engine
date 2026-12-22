"use client";

import { sceneSpace, type GameVec3 } from "@pointclick-engine/engine-core";
import { entityPath, getIn, type EntityRef } from "../../editor-model/commands";
import type { EntityKind, SceneDoc } from "../../editor-model/sceneDoc";
import { KIND_LABELS } from "./Outliner";
import styles from "./editor.module.css";

const space = sceneSpace();
/** Cómo se mide cada tipo en píxeles del fondo (ADR-0019): los cuerpos por los pies. */
const pointKind = (kind: EntityKind) => (kind === "npc" || kind === "spawn" ? "body" : kind === "item" ? "item" : "point");
const positionOf = (ref: EntityRef, entity: unknown): GameVec3 | undefined => {
  if (ref.kind === "spawn") return entity as GameVec3;
  const e = entity as { position?: GameVec3; worldPosition?: GameVec3 } | undefined;
  return ref.kind === "item" ? e?.worldPosition : e?.position;
};

/**
 * El inspector (21.05; el generado por esquema es la 21.07): qué es lo seleccionado, su posición en mundo y en
 * píxeles del fondo, y sus datos. La posición ya se edita (con deshacer); lo demás, de momento, se lee.
 */
export function Inspector({ doc, active, readonly, onMove, onEndEdit }: {
  doc: SceneDoc;
  active: EntityRef | null;
  readonly: boolean;
  onMove: (ref: EntityRef, position: GameVec3) => void;
  onEndEdit: () => void;
}) {
  if (!active) return <p className={styles.empty}>Selecciona algo en la jerarquía.</p>;
  const path = entityPath(doc, active);
  const entity = path ? getIn(doc, path) : undefined;
  if (entity === undefined) return <p className={styles.empty}>{active.id} ya no está en la escena.</p>;
  const position = positionOf(active, entity);
  const pixel = position && space.toPixels(position, pointKind(active.kind));

  return (
    <div className={styles.inspector}>
      <p className={styles.kind}>{KIND_LABELS[active.kind]}</p>
      <h2 className={styles.title}>{active.id}</h2>
      {position && (
        <fieldset className={styles.fields}>
          <legend>Posición</legend>
          <div className={styles.vector}>
            {(["x", "y", "z"] as const).map((axis, i) => (
              <label key={axis}>
                <span>{axis}</span>
                <input
                  type="number"
                  step={0.05}
                  value={position[i]}
                  disabled={readonly}
                  data-testid={`inspector-${axis}`}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isFinite(v)) return;
                    const next = [...position] as GameVec3;
                    next[i] = v;
                    onMove(active, next);
                  }}
                  onBlur={onEndEdit}
                />
              </label>
            ))}
          </div>
          {pixel && (
            <p className={styles.hint}>
              Píxel del fondo {pixel.px[0]}, {pixel.px[1]}{pixel.floor !== undefined ? ` · fila del suelo ${pixel.floor}` : ""}
            </p>
          )}
        </fieldset>
      )}
      <details className={styles.raw} open={!position}>
        <summary>Datos</summary>
        <pre>{JSON.stringify(entity, null, 2)}</pre>
      </details>
    </div>
  );
}
