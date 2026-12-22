"use client";

import type { DocPath } from "../../editor-model/commands";
import { ENUMS, isColor, isNumberTuple, isPointList, KIND_ENUMS, RANGES, READONLY_KEYS, stepFor, vectorLabels } from "../../editor-model/properties";
import type { EntityKind } from "../../editor-model/sceneDoc";
import styles from "./editor.module.css";

export type Change = (path: DocPath, value: unknown) => void;

/** Propiedades que son una imagen: se eligen de las de public/assets (autocompletado) y se ven en miniatura. */
const IMAGE_KEYS = new Set(["image", "background", "dark", "emissive", "depthMap", "nightImage", "spriteUrl", "textureUrl"]);

const toNumber = (text: string): number | undefined => {
  const n = Number(text);
  return text.trim() !== "" && Number.isFinite(n) ? n : undefined;
};

/** Un número: campo y, si su propiedad tiene rango, deslizador. */
function NumberField({ name, value, path, readonly, onChange, onEnd }: { name: string; value: number; path: DocPath; readonly: boolean; onChange: Change; onEnd: () => void }) {
  const range = RANGES[name];
  return (
    <div className={styles.numberField}>
      {range && <input type="range" min={range[0]} max={range[1]} step={range[2]} value={value} disabled={readonly} aria-label={`${name} (deslizador)`}
        onChange={(e) => onChange(path, Number(e.target.value))} onPointerUp={onEnd} onKeyUp={onEnd} />}
      <input type="number" step={stepFor(name, value)} value={value} disabled={readonly} aria-label={name} data-testid={`prop-${path.join(".")}`}
        onChange={(e) => { const n = toNumber(e.target.value); if (n !== undefined) onChange(path, n); }} onBlur={onEnd} />
    </div>
  );
}

/**
 * Un valor del documento con el control que le toca, recursivo para objetos y listas (21.07). Las rutas son
 * absolutas en el documento; cada cambio es un comando (un gesto, un paso de deshacer).
 */
export function ValueField({ name, value, path, kind, readonly, onChange, onEnd }: {
  name: string; value: unknown; path: DocPath; kind: EntityKind; readonly: boolean; onChange: Change; onEnd: () => void;
}) {
  const locked = readonly || READONLY_KEYS.has(name);
  if (typeof value === "number") return <NumberField name={name} value={value} path={path} readonly={locked} onChange={onChange} onEnd={onEnd} />;
  if (typeof value === "boolean") {
    return <input type="checkbox" checked={value} disabled={locked} aria-label={name} onChange={(e) => { onChange(path, e.target.checked); onEnd(); }} />;
  }
  if (typeof value === "string") {
    const options = name === "kind" ? KIND_ENUMS[kind] : ENUMS[name];
    if (options && !locked) {
      return <select value={value} aria-label={name} onChange={(e) => { onChange(path, e.target.value); onEnd(); }}>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>;
    }
    if (isColor(value)) {
      return <div className={styles.colorField}>
        <input type="color" value={value.length === 4 ? `#${value.slice(1).split("").map((c) => c + c).join("")}` : value} disabled={locked}
          aria-label={name} onChange={(e) => onChange(path, e.target.value)} onBlur={onEnd} />
        <code>{value}</code>
      </div>;
    }
    if (IMAGE_KEYS.has(name)) {
      return <div className={styles.imageField}>
        {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de un recurso local */}
        {value && <img src={value} alt="" className={styles.thumb} />}
        <input type="text" value={value} disabled={locked} aria-label={name} list="editor-assets" placeholder="/assets/…"
          onChange={(e) => onChange(path, e.target.value)} onBlur={onEnd} />
      </div>;
    }
    return <input type="text" value={value} disabled={locked || name === "kind"} aria-label={name} onChange={(e) => onChange(path, e.target.value)} onBlur={onEnd} />;
  }
  if (isNumberTuple(value)) {
    const labels = vectorLabels(name, value.length);
    return <div className={styles.vector} style={{ gridTemplateColumns: `repeat(${value.length}, minmax(0, 1fr))` }}>
      {value.map((v, i) => <label key={i}><span>{labels[i]}</span>
        <input type="number" step={stepFor(name, v)} value={v} disabled={locked} aria-label={`${name} ${labels[i]}`} data-testid={`prop-${[...path, i].join(".")}`}
          onChange={(e) => { const n = toNumber(e.target.value); if (n === undefined) return; const next = [...value]; next[i] = n; onChange(path, next); }}
          onBlur={onEnd} />
      </label>)}
    </div>;
  }
  if (isPointList(value)) {
    return <p className={styles.hint}>{value.length} puntos · selecciona el elemento y arrastra sus vértices en la vista de juego (doble clic añade, clic derecho quita)</p>;
  }
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
    return <input type="text" value={value.join(", ")} disabled={locked} aria-label={name}
      onChange={(e) => onChange(path, e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} onBlur={onEnd} />;
  }
  if (Array.isArray(value)) {
    return <div className={styles.nested}>
      {value.length === 0 && <p className={styles.hint}>vacía</p>}
      {value.map((v, i) => <details key={i}><summary>{(v as { id?: string })?.id ?? `${name} ${i + 1}`}</summary>
        <Fields value={v} path={[...path, i]} kind={kind} readonly={readonly} onChange={onChange} onEnd={onEnd} />
      </details>)}
    </div>;
  }
  if (value && typeof value === "object") {
    return <div className={styles.nested}><Fields value={value} path={path} kind={kind} readonly={readonly} onChange={onChange} onEnd={onEnd} /></div>;
  }
  return <code>{String(value)}</code>;
}

/** Las propiedades de un objeto, una por fila; `removable` lleva un botón para quitarla. */
export function Fields({ value, path, kind, readonly, onChange, onEnd, keys, removable }: {
  value: unknown; path: DocPath; kind: EntityKind; readonly: boolean; onChange: Change; onEnd: () => void;
  /** Solo estas claves (el fondo enseña algunas del documento). */
  keys?: readonly string[];
  removable?: ReadonlySet<string>;
}) {
  if (!value || typeof value !== "object") return null;
  const entries = Object.entries(value).filter(([k]) => !keys || keys.includes(k));
  return <>
    {entries.map(([k, v]) => (
      <div key={k} className={styles.prop}>
        <span className={styles.propName} title={[...path, k].join(".")}>{k}</span>
        <div className={styles.propValue}>
          <ValueField name={k} value={v} path={[...path, k]} kind={kind} readonly={readonly} onChange={onChange} onEnd={onEnd} />
        </div>
        {removable?.has(k) && !readonly && <button type="button" className={styles.remove} aria-label={`Quitar ${k}`} title={`Quitar ${k}`}
          onClick={() => { onChange([...path, k], undefined); onEnd(); }}>×</button>}
      </div>
    ))}
  </>;
}
