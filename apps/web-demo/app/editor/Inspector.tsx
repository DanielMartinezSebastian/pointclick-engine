"use client";

import { sceneSpace, type GameVec3 } from "@pointclick-engine/engine-core";
import { entityPath, getIn, type EntityRef } from "../../editor-model/commands";
import { placements } from "../../editor-model/placement";
import { OPTIONAL } from "../../editor-model/properties";
import { GLOBAL_KINDS, type EntityKind, type SceneDoc } from "../../editor-model/sceneDoc";
import { KIND_LABELS } from "./Outliner";
import { Fields, ValueField, type Change } from "./PropertyEditor";
import styles from "./editor.module.css";

const space = sceneSpace();
const pointKind = (kind: EntityKind) => (kind === "npc" || kind === "spawn" ? "body" : kind === "item" ? "item" : "point");

/**
 * El inspector (21.07): todas las propiedades de lo seleccionado, cada una con su control, y las opcionales de su
 * tipo para añadir o quitar. Cada cambio es un comando con deshacer. La lógica (condiciones, verbos) no está aquí:
 * vive en `scenes.ts`.
 */
export function Inspector({ doc, logic, active, readonly, onChange, onEndEdit }: {
  doc: SceneDoc;
  /** La lógica de lo seleccionado en `scenes.ts` (condiciones, verbos, guiones): se ve, no se edita. */
  logic?: Record<string, unknown>;
  active: EntityRef | null;
  readonly: boolean;
  onChange: Change;
  onEndEdit: () => void;
}) {
  if (!active) return <p className={styles.empty}>Selecciona algo en la jerarquía o en una vista.</p>;
  const path = entityPath(doc, active);
  const entity = path ? getIn(doc, path) : undefined;
  if (entity === undefined) return <p className={styles.empty}>{active.id} ya no está en la escena.</p>;
  // Lo de la aventura (linterna, superficie) no está en una escena: no tiene posición.
  const placement = GLOBAL_KINDS.has(active.kind) ? undefined : placements(doc).find((p) => p.ref.kind === active.kind && p.ref.id === active.id);
  const pixel = placement && space.toPixels(placement.position as GameVec3, pointKind(active.kind));
  const optional = OPTIONAL[active.kind] ?? {};
  const present = active.kind === "background" ? new Set<string>() : new Set(Object.keys(entity as object));
  // La iluminación de la escena enseña lo suyo; las luces, partículas y paredes de sombra tienen su entrada.
  const lightingKeys = active.kind === "lighting" ? Object.keys(entity as object).filter((k) => !["lights", "particles", "shadowWalls"].includes(k)) : undefined;
  const missing = Object.keys(optional).filter((k) => !present.has(k));
  const common = { kind: active.kind, readonly, onChange, onEnd: onEndEdit };

  return (
    <div className={styles.inspector} data-testid="inspector">
      <p className={styles.kind}>{KIND_LABELS[active.kind]}</p>
      <h2 className={styles.title}>{active.id}</h2>
      {pixel && (
        <p className={styles.hint} data-testid="inspector-pixel">
          Píxel del fondo {pixel.px[0]}, {pixel.px[1]}{pixel.floor !== undefined ? ` · fila del suelo ${pixel.floor}` : ""}
        </p>
      )}
      <div className={styles.props}>
        {active.kind === "background" ? (
          <Fields value={doc} path={[]} keys={["background"]} {...common} />
        ) : active.kind === "spawn" ? (
          <div className={styles.prop}>
            <span className={styles.propName}>position</span>
            <div className={styles.propValue}><ValueField name="position" value={entity} path={["playerSpawn"]} {...common} /></div>
          </div>
        ) : (
          <Fields value={entity} path={path!} keys={lightingKeys} removable={new Set(Object.keys(optional))} {...common} />
        )}
      </div>
      {missing.length > 0 && !readonly && (
        <label className={styles.add}>
          <span>Añadir propiedad</span>
          <select value="" aria-label="Añadir propiedad" onChange={(e) => {
            const key = e.target.value;
            if (!key) return;
            onChange([...path!, key], structuredClone(optional[key]));
            onEndEdit();
          }}>
            <option value="">—</option>
            {missing.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
      )}
      {logic && (
        <details className={styles.logic} data-testid="inspector-logic">
          <summary><span className={styles.logicBadge}>Lógica</span> {Object.keys(logic).join(", ")} · en scenes.ts, solo lectura</summary>
          <p className={styles.hint}>Se edita en <code>adventure-content/scenes.ts</code>. Mientras tenga lógica, no se borra desde el editor.</p>
          <pre>{JSON.stringify(logic, null, 2)}</pre>
        </details>
      )}
      <details className={styles.raw}>
        <summary>Datos (JSON)</summary>
        <pre>{JSON.stringify(active.kind === "background" ? { background: doc.background } : lightingKeys ? Object.fromEntries(lightingKeys.map((k) => [k, (entity as Record<string, unknown>)[k]])) : entity, null, 2)}</pre>
      </details>
    </div>
  );
}
