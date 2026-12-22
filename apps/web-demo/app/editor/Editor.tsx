"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from "react";
import type { GameVec3 } from "@pointclick-engine/engine-core";
import type { LightingQuality } from "@pointclick-engine/engine-renderer-r3f";

import { LAYOUT_SCENE_IDS, loadLayout } from "../../adventure-content/scene-layouts";
import { ADVENTURE_LAYOUT_LOGIC } from "../../adventure-content/scenes";
import { move, setAt, type DocPath, type EntityRef } from "../../editor-model/commands";
import { editorReducer, initialEditor, saveBadge } from "../../editor-model/editorState";
import { canRedo, canUndo } from "../../editor-model/history";
import { keyLabel, matchShortcut, SHORTCUTS, shortcutAllowed, type ShortcutId } from "../../editor-model/keymap";
import { clampPanel, parsePanels, type PanelId, type PanelLayout } from "../../editor-model/panels";
import { flagsOf, previewScene, withoutHidden } from "../../editor-model/placement";
import { validateLayout, type EntityKind, type SceneDoc } from "../../editor-model/sceneDoc";
import { applyAdventureLighting } from "../../adventure-content/lighting";
import { GameView } from "./GameView";
import { Markers } from "./Markers";
import { View3D } from "./View3D";
import { Inspector } from "./Inspector";
import { Outliner } from "./Outliner";
import { Splitter } from "./Splitter";
import styles from "./editor.module.css";

const SCENE_LABELS: Record<string, string> = {
  "adv-room": "Habitación", "adv-town": "Pueblo", "adv-mine": "Mina", "adv-backlog": "Backlog", "adv-engine": "Sala de máquinas", "adv-heap": "Heap",
};
const PANELS_KEY = "pointclick.editor.v1.panels";
const SCENE_KEY = "pointclick.editor.v1.scene";
const VIEW_KEY = "pointclick.editor.v1.views";
const MARKERS_KEY = "pointclick.editor.v1.markers";
/** Ojos y candados de cada escena: preferencias de este navegador, no del documento. */
const layersKey = (sceneId: string) => `pointclick.editor.v1.layers.${sceneId}`;
type Layers = { hidden: string[]; locked: string[] };
function readLayers(sceneId: string): Layers {
  try {
    const raw = JSON.parse(readStored(layersKey(sceneId)) ?? "{}") as Partial<Layers>;
    return { hidden: Array.isArray(raw.hidden) ? raw.hidden : [], locked: Array.isArray(raw.locked) ? raw.locked : [] };
  } catch {
    return { hidden: [], locked: [] };
  }
}
type Views = "game" | "3d" | "split";
const toggleAll = (set: ReadonlySet<string>, keys: string[]) => {
  const next = new Set(set);
  const on = keys.some((k) => !next.has(k));
  for (const k of keys) if (on) next.add(k); else next.delete(k);
  return next;
};

function readStored(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStored(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* sin almacenamiento: se usan los valores por defecto */ }
}
const shortcutKeys = (id: ShortcutId) => keyLabel(SHORTCUTS.find((s) => s.id === id)!.keys[0]!);
const refOfKey = (key: string | null): EntityRef | null => {
  if (!key) return null;
  const at = key.indexOf(":");
  return { kind: key.slice(0, at) as EntityKind, id: key.slice(at + 1) };
};

type Line = { level: "info" | "warn" | "error"; text: string };

/**
 * El editor de escenas (fase 21, ADR-0018). 21.05: el armazón — barra, jerarquía, vistas, inspector y consola,
 * con divisores, paneles plegables y un único mapa de atajos. Las vistas llegan en 21.08–21.09.
 */
export default function Editor() {
  const [sceneId, setSceneId] = useState(() => {
    const stored = readStored(SCENE_KEY);
    return stored && LAYOUT_SCENE_IDS.includes(stored) ? stored : LAYOUT_SCENE_IDS[0]!;
  });
  const [state, dispatch] = useReducer(editorReducer, sceneId, (id) => initialEditor(loadLayout(id)));
  const [panels, setPanels] = useState<PanelLayout>(() => parsePanels(readStored(PANELS_KEY)));
  const [quality, setQuality] = useState<LightingQuality>("medium");
  const [lines, setLines] = useState<Line[]>([]);
  const [layers, setLayers] = useState(() => ({ sceneId, ...readLayers(sceneId) }));
  const [views, setViews] = useState<Views>(() => (["game", "3d", "split"].includes(readStored(VIEW_KEY) ?? "") ? (readStored(VIEW_KEY) as Views) : "game"));
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [showMarkers, setShowMarkers] = useState(() => readStored(MARKERS_KEY) !== "off");
  const toggleMarkers = useCallback(() => setShowMarkers((on) => { writeStored(MARKERS_KEY, on ? "off" : "on"); return !on; }), []);
  const log = useCallback((line: Line) => setLines((prev) => [...prev.slice(-49), line]), []);

  const doc = state.history.doc;
  const readonly = state.mode === "readonly";

  // Al cambiar de escena: el archivo de disco por la ruta de desarrollo; si no existe (producción), el del paquete.
  // Solo al cambiar de escena: guardar cambia el JSON y Fast Refresh vuelve a correr los efectos, y recargar
  // aquí borraría la selección, el historial y lo que no se haya guardado.
  const loadedScene = useRef<string | null>(null);
  useEffect(() => {
    if (loadedScene.current === sceneId) return;
    let cancelled = false;
    writeStored(SCENE_KEY, sceneId);
    fetch(`/api/editor/layout/${sceneId}`)
      .then(async (res) => (res.ok ? ((await res.json()) as { doc: SceneDoc; hash: string }) : null))
      .catch(() => null)
      .then((found) => {
        if (cancelled) return;
        loadedScene.current = sceneId;
        if (found) dispatch({ type: "load", doc: found.doc, mode: "dev", hash: found.hash });
        else dispatch({ type: "load", doc: loadLayout(sceneId), mode: "readonly" });
        log({ level: "info", text: `${SCENE_LABELS[sceneId] ?? sceneId}: ${found ? "leída del disco" : "solo lectura (sin ruta de desarrollo)"}` });
      });
    return () => { cancelled = true; };
  }, [sceneId, log]);

  const save = useCallback(async () => {
    if (readonly) return;
    dispatch({ type: "saving" });
    try {
      const res = await fetch(`/api/editor/layout/${doc.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doc, baseHash: state.hash }),
      });
      const body = (await res.json()) as { hash?: string; error?: string; issues?: { message: string }[] };
      if (res.ok && body.hash) {
        dispatch({ type: "saved", doc, hash: body.hash });
        log({ level: "info", text: `Guardado layout/${doc.id}.json` });
        return;
      }
      const message = res.status === 409 ? "El archivo cambió fuera del editor: recarga la escena" : body.error ?? `Error ${res.status}`;
      dispatch({ type: "save-failed", message });
      log({ level: "error", text: message });
      for (const issue of body.issues ?? []) log({ level: "error", text: issue.message });
    } catch (error) {
      dispatch({ type: "save-failed", message: (error as Error).message });
    }
  }, [doc, readonly, state.hash, log]);

  const togglePanel = useCallback((panel: PanelId) => setPanels((p) => {
    const next = { ...p, hidden: { ...p.hidden, [panel]: !p.hidden[panel] } };
    writeStored(PANELS_KEY, JSON.stringify(next));
    return next;
  }), []);

  // Un único mapa de atajos (`editor-model/keymap`); al escribir en un campo solo vale guardar.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const shortcut = matchShortcut(event);
      if (!shortcut) return;
      const target = event.target as HTMLElement | null;
      if (!shortcutAllowed(shortcut, { tag: target?.tagName, editable: target?.isContentEditable })) return;
      event.preventDefault();
      const focus = (region: "outliner" | "viewports" | "inspector" | "console") => document.getElementById(`editor-${region}`)?.focus();
      switch (shortcut.id) {
        case "undo": dispatch({ type: "undo" }); break;
        case "redo": dispatch({ type: "redo" }); break;
        case "save": void save(); break;
        case "focus-outliner": focus("outliner"); break;
        case "focus-viewports": focus("viewports"); break;
        case "focus-inspector": focus("inspector"); break;
        case "focus-console": focus("console"); break;
        case "toggle-outliner": togglePanel("outliner"); break;
        case "toggle-inspector": togglePanel("inspector"); break;
        case "toggle-console": togglePanel("console"); break;
        case "toggle-markers": toggleMarkers(); break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Avisar antes de cerrar con cambios sin guardar.
  const badge = saveBadge(state);
  useEffect(() => {
    if (badge.symbol !== "●") return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [badge.symbol]);

  const resize = (panel: PanelId) => (size: number) => setPanels((p) => ({ ...p, [panel]: clampPanel(panel, size) }));
  const commitPanels = () => setPanels((p) => { writeStored(PANELS_KEY, JSON.stringify(p)); return p; });

  const active = refOfKey(state.selection.active);
  const seal = useCallback(() => dispatch({ type: "seal" }), []);
  // Arrastrar en una vista: un arrastre es un paso de deshacer (se cierra al soltar, `seal`).
  const onMove = useCallback((ref: EntityRef, position: GameVec3) => {
    dispatch({ type: "command", command: move(doc, ref, position), coalesce: `move:${ref.kind}:${ref.id}` });
  }, [doc]);
  // Un campo del inspector: los cambios seguidos del mismo campo, un paso.
  const onChange = useCallback((path: DocPath, value: unknown) => {
    // Etiqueta legible para deshacer: «intensity de desk-lamp».
    const name = [...path].reverse().find((k) => typeof k === "string") ?? "valor";
    const owner = state.selection.active?.slice(state.selection.active.indexOf(":") + 1);
    const label = `${value === undefined ? "Quitar" : "Cambiar"} ${name}${owner ? ` de ${owner}` : ""}`;
    dispatch({ type: "command", command: setAt(doc, path, value, label), coalesce: `prop:${path.join(".")}` });
  }, [doc, state.selection.active]);
  const onSelect = useCallback((ref: EntityRef | null, additive: boolean) => dispatch({ type: "select", ref, additive }), []);

  const logic = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === doc.id);
  const issues = useMemo(() => (logic ? validateLayout(logic, doc) : []), [logic, doc]);
  const sceneFlags = useMemo(() => (logic ? flagsOf(logic) : []), [logic]);

  // Ojos y candados de la escena abierta (si se acaba de cambiar de escena, los suyos).
  const current = layers.sceneId === doc.id ? layers : { sceneId: doc.id, ...readLayers(doc.id) };
  const hidden = useMemo(() => new Set(current.hidden), [current.hidden]);
  const locked = useMemo(() => new Set(current.locked), [current.locked]);
  const updateLayers = (field: "hidden" | "locked", keys: string[]) => {
    const next = { ...current, [field]: [...toggleAll(field === "hidden" ? hidden : locked, keys)] };
    setLayers(next);
    writeStored(layersKey(doc.id), JSON.stringify({ hidden: next.hidden, locked: next.locked }));
  };
  const selected = useMemo(() => new Set(state.selection.keys), [state.selection.keys]);
  // Lo que pintan las vistas: lo visible del documento con su lógica, como en `/adventure`.
  const preview = useMemo(() => (logic ? applyAdventureLighting(previewScene(doc, logic, hidden)) : null), [doc, logic, hidden]);
  const visibleDoc = useMemo(() => withoutHidden(doc, hidden), [doc, hidden]);
  const chooseViews = (next: Views) => { setViews(next); writeStored(VIEW_KEY, next); };

  const undoLabel = state.history.past.at(-1)?.label;
  const redoLabel = state.history.future[0]?.label;
  const grid = {
    "--outliner": panels.hidden.outliner ? "0px" : `${panels.outliner}px`,
    "--inspector": panels.hidden.inspector ? "0px" : `${panels.inspector}px`,
    "--console": panels.hidden.console ? "0px" : `${panels.console}px`,
    "--split-outliner": panels.hidden.outliner ? "0px" : "5px",
    "--split-inspector": panels.hidden.inspector ? "0px" : "5px",
    "--split-console": panels.hidden.console ? "0px" : "5px",
  } as CSSProperties;

  return (
    <div className={styles.editor} data-testid="editor" data-scene={doc.id} data-mode={state.mode}>
      {/* En desarrollo, hueco para el indicador de Next, que se pinta en esa esquina. */}
      <header className={styles.toolbar} data-dev={process.env.NODE_ENV === "development" || undefined}>
        <strong className={styles.brand}>Editor</strong>
        <label className={styles.tool}>
          <span>Escena</span>
          <select value={sceneId} onChange={(e) => { setSceneId(e.target.value); setLayers({ sceneId: e.target.value, ...readLayers(e.target.value) }); }} data-testid="editor-scene">
            {LAYOUT_SCENE_IDS.map((id) => <option key={id} value={id}>{SCENE_LABELS[id] ?? id}</option>)}
          </select>
        </label>
        <div className={styles.segmented} role="group" aria-label="Modo">
          <button type="button" aria-pressed="true">Editar</button>
          <button type="button" aria-pressed="false" disabled title="Jugar llega en la tarea 21.12">▶ Jugar</button>
        </div>
        <div className={styles.toolGroup}>
          <button type="button" disabled={!canUndo(state.history)} onClick={() => dispatch({ type: "undo" })}
            title={`Deshacer (${shortcutKeys("undo")})`} data-testid="editor-undo">
            ↶ {undoLabel ?? "Deshacer"}
          </button>
          <button type="button" disabled={!canRedo(state.history)} onClick={() => dispatch({ type: "redo" })}
            title={`Rehacer (${shortcutKeys("redo")})`} data-testid="editor-redo">
            ↷ {redoLabel ?? "Rehacer"}
          </button>
        </div>
        <div className={styles.segmented} role="group" aria-label="Vistas">
          {(["game", "split", "3d"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={views === v} onClick={() => chooseViews(v)} data-testid={`views-${v}`}>
              {{ game: "Juego", split: "Juego + 3D", "3d": "3D" }[v]}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={showMarkers} onClick={toggleMarkers} data-testid="toggle-markers"
          title={`Marcadores de la vista de juego (${shortcutKeys("toggle-markers")})`}>Marcadores</button>
        <details className={styles.flags}>
          <summary>Historia{Object.values(flags).some(Boolean) ? " ●" : ""}</summary>
          <div className={styles.flagsMenu}>
            <p className={styles.hint}>Flags de esta escena: lo que se ve con cada estado (la puerta reparada, la noche…).</p>
            {sceneFlags.map((flag) => (
              <label key={flag}><input type="checkbox" checked={Boolean(flags[flag])} onChange={(e) => setFlags((f) => ({ ...f, [flag]: e.target.checked }))} data-testid={`flag-${flag}`} /> {flag}</label>
            ))}
          </div>
        </details>
        <label className={styles.tool}>
          <span>Calidad</span>
          <select value={quality} onChange={(e) => setQuality(e.target.value as LightingQuality)}>
            <option value="low">Baja</option>
            <option value="medium">Media</option>
            <option value="high">Alta</option>
          </select>
        </label>
        <div className={styles.toolGroup} role="group" aria-label="Paneles">
          {(["outliner", "inspector", "console"] as const).map((panel) => (
            <button key={panel} type="button" aria-pressed={!panels.hidden[panel]} onClick={() => togglePanel(panel)}
              title={`${{ outliner: "Jerarquía", inspector: "Inspector", console: "Consola" }[panel]} (${shortcutKeys(`toggle-${panel}`)})`}>
              {{ outliner: "Jerarquía", inspector: "Inspector", console: "Consola" }[panel]}
            </button>
          ))}
        </div>
        <div className={styles.save}>
          <span className={styles.badge} data-status={badge.symbol} title={badge.text} data-testid="editor-save-status">{badge.symbol}</span>
          <span className={styles.saveText}>{badge.text}</span>
          <button type="button" disabled={readonly || badge.symbol !== "●"} onClick={() => void save()}
            title={`Guardar en el repo (${shortcutKeys("save")})`} data-testid="editor-save">Guardar</button>
        </div>
      </header>

      <main className={styles.main} style={grid}>
        {!panels.hidden.outliner && (
          <>
            <section id="editor-outliner" tabIndex={-1} className={styles.panelOutliner} aria-label="Jerarquía">
              <h2 className={styles.panelTitle}>Jerarquía</h2>
              <Outliner doc={doc} selection={state.selection} hidden={hidden} locked={locked} onSelect={onSelect}
                onToggleHidden={(keys) => updateLayers("hidden", keys)} onToggleLocked={(keys) => updateLayers("locked", keys)} />
            </section>
            <Splitter label="Ancho de la jerarquía" area="so" orientation="vertical" value={panels.outliner} direction={1} onResize={resize("outliner")} onCommit={commitPanels} />
          </>
        )}
        <section id="editor-viewports" tabIndex={-1} className={styles.viewports} aria-label="Vistas">
          <div className={styles.viewGrid} data-views={views}>
            {views !== "3d" && preview && (
              <div className={styles.viewport}>
                <span className={styles.viewLabel}>Juego · {{ low: "baja", medium: "media", high: "alta" }[quality]}</span>
                <div className={styles.frame} data-testid="editor-game">
                  <GameView scene={preview} flags={flags} quality={quality} />
                  <Markers doc={visibleDoc} visible={showMarkers} selected={selected} locked={locked} onSelect={onSelect} onMove={onMove} onEndMove={seal} />
                </div>
              </div>
            )}
            {views !== "game" && preview && (
              <div className={styles.viewport}>
                <span className={styles.viewLabel}>3D · arrastra para girar, rueda para acercar</span>
                <View3D doc={visibleDoc} scene={preview} selected={selected} active={state.selection.active} locked={locked}
                  onSelect={onSelect} onMove={onMove} onEndMove={seal} />
              </div>
            )}
          </div>
        </section>
        {!panels.hidden.inspector && (
          <>
            <Splitter label="Ancho del inspector" area="si" orientation="vertical" value={panels.inspector} direction={-1} onResize={resize("inspector")} onCommit={commitPanels} />
            <section id="editor-inspector" tabIndex={-1} className={styles.panelInspector} aria-label="Inspector">
              <h2 className={styles.panelTitle}>Inspector</h2>
              <Inspector doc={doc} active={active} readonly={readonly} onChange={onChange} onEndEdit={seal} />
            </section>
          </>
        )}
        {!panels.hidden.console && (
          <>
            <Splitter label="Alto de la consola" area="sc" orientation="horizontal" value={panels.console} direction={-1} onResize={resize("console")} onCommit={commitPanels} />
            <section id="editor-console" tabIndex={-1} className={styles.panelConsole} aria-label="Consola">
              <h2 className={styles.panelTitle}>Consola <span>{issues.length ? `${issues.length} avisos` : "sin avisos"}</span></h2>
              <ul className={styles.lines} data-testid="editor-console">
                {issues.map((issue) => <li key={issue.message} data-level="warn">{issue.message}</li>)}
                {lines.map((line, i) => <li key={i} data-level={line.level}>{line.text}</li>)}
              </ul>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
