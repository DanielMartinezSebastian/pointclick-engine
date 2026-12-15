"use client";

import { useEffect, useState } from "react";
import { clamp, exportDocument, parseDocument, snapPoint, type MaskDocument, type Point, type Shape } from "../../../lab-content/mask-editor/geometry";
import heap from "../../../lab-content/mask-editor/examples/heap.json";
import MaskCanvas, { type DraftShape } from "./MaskCanvas";
import styles from "./mask-editor.module.css";

const storageKey = (background: string) => `pointclick.mask-editor.v1.${background}`;
function saveDraft(background: string, shapes: DraftShape[]): string {
  try {
    localStorage.setItem(storageKey(background), JSON.stringify({ document: exportDocument({ background, shapes }), finished: shapes.map((s) => s.finished) }));
    return "Borrador guardado en este navegador";
  } catch { return "No se pudo guardar en este navegador. Descarga el JSON para conservarlo."; }
}

export default function MaskEditor({ backgrounds }: { backgrounds: string[] }) {
  const [background, setBackground] = useState(backgrounds.includes("bg-heap.jpg") ? "bg-heap.jpg" : backgrounds[0]);
  const [imported, setImported] = useState<MaskDocument | null>(null);
  const applyImport = (document: MaskDocument) => {
    if (!backgrounds.includes(document.background)) throw new Error("El fondo del JSON no está disponible en este editor");
    setImported(document); setBackground(document.background);
  };
  if (!background) return <main className={styles.lab}><p role="alert">No hay fondos JPG disponibles.</p></main>;
  return <EditorWorkspace key={background} background={background} backgrounds={backgrounds} imported={imported}
    onBackground={(next) => { setImported(null); setBackground(next); }} onImport={applyImport} />;
}

function EditorWorkspace({ background, backgrounds, imported, onBackground, onImport }: {
  background: string; backgrounds: string[]; imported: MaskDocument | null;
  onBackground: (background: string) => void; onImport: (document: MaskDocument) => void;
}) {
  const [shapes, setShapes] = useState<DraftShape[]>([]);
  const [active, setActive] = useState(-1), [vertex, setVertex] = useState(-1);
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState(false), [snap, setSnap] = useState(false), [panMode, setPanMode] = useState(false);
  const [dimensions, setDimensions] = useState<Point>([1920, 1080]);
  const [status, setStatus] = useState("Abriendo borrador…"), [error, setError] = useState("");
  const [importText, setImportText] = useState("");
  const shape = shapes[active];
  const text = exportDocument({ background, shapes });
  useEffect(() => {
    let cancelled = false;
    // La restauración ocurre después de hidratar; no sobrescribe el borrador vacío.
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        if (imported?.background === background) {
          const next = imported.shapes.map((s) => ({ ...s, finished: s.points.length >= (s.kind === "polygon" ? 3 : 2) }));
          setShapes(next); setActive(next.length ? 0 : -1); setVertex(-1); setStatus(`JSON importado. ${saveDraft(background, next)}`);
        } else {
          const stored = localStorage.getItem(storageKey(background));
          if (stored) {
            const snapshot = JSON.parse(stored), document = parseDocument(snapshot.document);
            if (document.background !== background) throw new Error("El borrador pertenece a otro fondo");
            setShapes(document.shapes.map((s, i) => ({ ...s, finished: typeof snapshot.finished?.[i] === "boolean" ? snapshot.finished[i] : true })));
            setActive(document.shapes.length ? 0 : -1); setStatus("Borrador recuperado");
          } else setStatus("Sin formas. Crea un polígono o una polilínea.");
        }
      } catch { setStatus("No se pudo recuperar el borrador. Puedes seguir y exportar el trabajo."); }
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [background, imported]);
  const commit = (next: DraftShape[]) => { setShapes(next); setStatus(saveDraft(background, next)); setError(""); };
  const change = (next: DraftShape) => commit(shapes.map((s, i) => i === active ? next : s));
  const select = (index: number, point: number) => { setActive(index); setVertex(point); };
  const add = (kind: Shape["kind"]) => {
    let number = 1; const prefix = kind === "polygon" ? "hueco" : "cauce";
    while (shapes.some((s) => s.id === `${prefix}-${number}`)) number++;
    commit([...shapes, { id: `${prefix}-${number}`, kind, points: [], finished: false, ...(kind === "polyline" ? { widths: [] } : {}) }]); select(shapes.length, -1);
  };
  const removeVertex = () => {
    if (!shape || vertex < 0) return;
    const points = shape.points.filter((_, i) => i !== vertex);
    change({ ...shape, points, widths: shape.widths?.filter((_, i) => i !== vertex), finished: shape.finished && points.length >= (shape.kind === "polygon" ? 3 : 2) }); setVertex(-1);
  };
  const coordinate = (axis: 0 | 1, value: number) => {
    if (!shape || vertex < 0 || !Number.isFinite(value)) return;
    const p: Point = [...shape.points[vertex]]; p[axis] = clamp(value);
    change({ ...shape, points: shape.points.map((current, i) => i === vertex ? snap ? snapPoint(p, ...dimensions) : p : current) });
  };
  const importJson = (value: string) => { try { onImport(parseDocument(value)); setError(""); } catch (e) { setError((e as Error).message); } };
  const validText = () => { parseDocument(text); return text; };
  return <main className={styles.lab}>
    <header className={styles.header}><div><p>Point & Click / Herramientas de escena</p><h1>Dibuja el hueco.</h1></div><nav><a href="/lab/magma">Magma vivo ↗</a><a href="/lab/depth">Capas y cámara ↗</a></nav></header>
    <div className={styles.workspace}><section className={styles.preview}>
      <div className={styles.toolbar}>
        <button disabled={!ready} onClick={() => add("polygon")}>Nuevo polígono</button><button disabled={!ready} onClick={() => add("polyline")}>Nueva polilínea</button>
        <label><input type="checkbox" checked={panMode} onChange={(e) => setPanMode(e.target.checked)} />Desplazar vista</label>
        <output>{dimensions[0]} × {dimensions[1]} px</output>
      </div>
      <MaskCanvas background={background} shapes={shapes} active={active} vertex={vertex} ready={ready} preview={preview} snap={snap} panMode={panMode}
        onChange={change} onSelect={select} onSize={setDimensions} onError={setError} />
      <p className={styles.instructions}>Clic para añadir · Arrastra un vértice · Clic en una arista para insertar · Intro para terminar · Supr para borrar · Espacio + arrastre para desplazar</p>
      <p role="status" data-testid="editor-status" className={styles.status}>{status}</p>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={styles.exchange}>
        <div><h2>Datos del fondo</h2><p>Coordenadas 0–1 desde la esquina superior izquierda, con cuatro decimales.</p>
          <label className={styles.field}>JSON exportado<textarea aria-label="JSON exportado" readOnly value={text} spellCheck={false} /></label>
          <div className={styles.buttons}><button onClick={async () => { try { await navigator.clipboard.writeText(validText()); setStatus("JSON copiado"); } catch { setError("No se pudo copiar. Selecciona el JSON o descárgalo."); } }}>Copiar JSON</button>
            <button onClick={() => { try { const url = URL.createObjectURL(new Blob([validText()], { type: "application/json" })); const a = document.createElement("a"); a.href = url; a.download = `${background.replace(/\.jpg$/i, "")}-masks.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); } catch (e) { setError((e as Error).message); } }}>Descargar JSON</button></div>
        </div>
        <div><h2>Recuperar formas</h2><p>Importar sustituye las formas del fondo indicado en el documento.</p>
          <label className={styles.field}>JSON para importar<textarea value={importText} onChange={(e) => setImportText(e.target.value)} spellCheck={false} /></label>
          <div className={styles.buttons}><button onClick={() => importJson(importText)}>Importar JSON</button>
            <label className={styles.file}>Abrir archivo<input aria-label="Archivo JSON" type="file" accept=".json,application/json" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { try { importJson(await file.text()); } catch { setError("No se pudo leer el archivo"); } } e.target.value = ""; }} /></label></div>
          <button className={styles.example} onClick={() => importJson(JSON.stringify(heap))}>Cargar ejemplo del heap</button>
        </div>
      </div>
    </section><aside className={styles.controls} aria-label="Propiedades de las formas">
      <label className={styles.field}>Fondo<select aria-label="Fondo" value={background} onChange={(e) => onBackground(e.target.value)}>{backgrounds.map((b) => <option key={b} value={b}>{b.replace(/^bg-/, "").replace(/\.jpg$/i, "")}</option>)}</select></label>
      <label className={styles.toggle}><input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} />Vista previa del recorte</label>
      <label className={styles.toggle}><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} />Ajustar a píxeles</label>
      <h2>Formas <span>{shapes.length}</span></h2>
      <div className={styles.shapeList}>{shapes.map((s, i) => <button key={i} aria-pressed={i === active} onClick={() => select(i, -1)}><span>{s.id || "Sin nombre"}</span><small>{s.kind === "polygon" ? "Polígono" : "Polilínea"} · {s.points.length} puntos</small></button>)}</div>
      {!shape && <p className={styles.note}>Crea una forma para empezar a dibujar sobre el fondo.</p>}
      {shape && <fieldset><legend>Forma seleccionada</legend>
        <label className={styles.field}>Nombre de la forma<input value={shape.id} onChange={(e) => {
          const id = e.target.value;
          if (!id.trim() || shapes.some((s, i) => i !== active && s.id === id)) { setError("El nombre debe ser único y no estar vacío"); return; }
          change({ ...shape, id });
        }} /></label>
        <p className={styles.note}>{shape.finished ? "Terminada. Puedes mover vértices o insertar en las aristas." : "En dibujo. Añade puntos sobre el fondo y termina con Intro."}</p>
        <div className={styles.buttons}><button disabled={shape.points.length < (shape.kind === "polygon" ? 3 : 2) || shape.finished} onClick={() => change({ ...shape, finished: true })}>Terminar forma</button>
          <button onClick={() => { commit(shapes.filter((_, i) => i !== active)); select(-1, -1); }}>Eliminar forma</button></div>
        <label className={styles.field}>Vértice<select aria-label="Vértice" value={vertex} onChange={(e) => setVertex(Number(e.target.value))}><option value={-1}>Sin seleccionar</option>{shape.points.map((_, i) => <option key={i} value={i}>Punto {i + 1}</option>)}</select></label>
        {vertex >= 0 && shape.points[vertex] && <>
          <div className={styles.coordinates}>{([0, 1] as const).map((axis) => <label key={axis} className={styles.field}>{axis === 0 ? "X normalizada" : "Y normalizada"}<input type="number" min="0" max="1" step="0.0001" value={Number(shape.points[vertex][axis].toFixed(4))} onChange={(e) => coordinate(axis, e.target.valueAsNumber)} /></label>)}</div>
          {shape.kind === "polyline" && <label className={styles.field}>Ancho del vértice <output>{(shape.widths?.[vertex] ?? .04).toFixed(3)}</output><input aria-label="Ancho del vértice" type="range" min="0" max="1" step="0.001" value={shape.widths?.[vertex] ?? .04} onChange={(e) => change({ ...shape, widths: shape.points.map((_, i) => i === vertex ? Number(e.target.value) : shape.widths?.[i] ?? .04) })} /></label>}
          <button onClick={removeVertex}>Eliminar vértice</button>
        </>}
      </fieldset>}
    </aside></div>
  </main>;
}
