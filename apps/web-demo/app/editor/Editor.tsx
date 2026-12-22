"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from "react";
import type { GameVec3, PlayerLight } from "@pointclick-engine/engine-core";
import type { LightingQuality } from "@pointclick-engine/engine-renderer-r3f";

import { LAYOUT_SCENE_IDS, loadLayout } from "../../adventure-content/scene-layouts";
import { ADVENTURE_LAYOUT_LOGIC } from "../../adventure-content/scenes";
import { add, batch, collectionPath, duplicate, entityKey, freeId, getIn, move, remove, reorder, setAt, type DocPath, type EntityRef } from "../../editor-model/commands";
import { newEntity } from "../../editor-model/templates";
import { ADVENTURE_CHARACTERS, adventureItems } from "../../adventure-content";
import { Icon } from "./icons";
import { ALWAYS_VISIBLE, KIND_LABELS } from "./Outliner";
import { editorReducer, initialEditor, saveBadge } from "../../editor-model/editorState";
import { canRedo, canUndo } from "../../editor-model/history";
import { keyLabel, matchShortcut, SHORTCUTS, shortcutAllowed, type ShortcutId } from "../../editor-model/keymap";
import { clampPanel, parsePanels, type PanelId, type PanelLayout } from "../../editor-model/panels";
import { editablePolygons, flagsOf, handlePixel, moveByPixels, placements, polygonPixel, previewScene, withoutHidden } from "../../editor-model/placement";
import { sceneSpace } from "@pointclick-engine/engine-core";
import { FIT_VIEW, ZoomFrame, type View } from "./ZoomFrame";
import { issueTarget, sceneIssues } from "../../editor-model/validation";
import { ADVENTURE_CONTENT } from "../../adventure-content";
import { validateContent, type ContentIssue } from "@pointclick-engine/engine-core";
import { GLOBAL_KINDS, logicFor, sceneFromLayout, validateLayout, type DocEntity, type EntityKind, type SceneDoc } from "../../editor-model/sceneDoc";
import GAME_SETTINGS from "../../adventure-content/layout/game.json";
import type { CharacterSurface } from "../../adventure-content/lighting";
import { applyAdventureLighting } from "../../adventure-content/lighting";
import { GameView } from "./GameView";
import { MARKER_COLORS, Markers, type Arrival, type Move, type Tool } from "./Markers";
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
const GIZMO_KEY = "pointclick.editor.v1.gizmos";
/** Los tipos de marcador que se pueden filtrar en la vista de juego. */
const GIZMO_KINDS: EntityKind[] = ["light", "particles", "npc", "spawn", "item", "hotspot", "transition", "wall", "interaction"];
const NUDGE: Record<string, [number, number]> = {
  "nudge-left": [-1, 0], "nudge-right": [1, 0], "nudge-up": [0, -1], "nudge-down": [0, 1],
  "nudge-left-far": [-10, 0], "nudge-right-far": [10, 0], "nudge-up-far": [0, -10], "nudge-down-far": [0, 10],
};
const CONTEXT = {
  itemIds: adventureItems.map((i) => i.id),
  sceneIds: LAYOUT_SCENE_IDS,
  characterIds: Object.keys(ADVENTURE_CHARACTERS),
};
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
/** Los ajustes de toda la aventura (layout/game.json): la linterna y la superficie de David. */
type GameSettings = { id: "game"; playerLight: Omit<PlayerLight, "when">; characterSurface: CharacterSurface };
const GLOBALS = (sceneId: string): DocEntity[] => [
  { kind: "player-light", id: "torch", name: "Linterna", parent: sceneId },
  { kind: "character-surface", id: "david", name: "Superficie de David", parent: sceneId },
];
/** Un indicador para los dos documentos: lo peor de los dos. */
function combineBadges(a: { symbol: string; text: string }, b: { symbol: string; text: string }) {
  for (const symbol of ["⚠", "…", "●", "—"]) {
    const found = [a, b].find((x) => x.symbol === symbol);
    if (found) return found;
  }
  return a;
}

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
  const [tool, setTool] = useState<Tool>("select");
  // Modo Jugar (21.12): la escena se juega tal cual; la edición queda bloqueada hasta parar.
  const [playing, setPlaying] = useState(false);
  const [help, setHelp] = useState(false);
  // Estados de historia guardados por escena (21.13): flags con nombre para volver a ellos.
  const [presetName, setPresetName] = useState("");
  const [presets, setPresets] = useState<{ sceneId: string; list: { name: string; flags: Record<string, boolean> }[] }>({ sceneId, list: [] });
  // Zoom y desplazamiento de la vista de juego, por escena (al cambiar de escena, la escena entera).
  const [zoomView, setZoomView] = useState<{ sceneId: string; view: View }>({ sceneId, view: FIT_VIEW });
  // Las imágenes de public/assets (solo en desarrollo): el autocompletado de las propiedades de imagen.
  const [assets, setAssets] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/editor/assets").then(async (res) => (res.ok ? ((await res.json()) as { assets: string[] }).assets : [])).catch(() => [])
      .then((list) => { if (!cancelled) setAssets(list); });
    return () => { cancelled = true; };
  }, []);
  const [focusBox, setFocusBox] = useState<{ box: [number, number, number, number]; nonce: number } | null>(null);
  const [hiddenKinds, setHiddenKinds] = useState<ReadonlySet<EntityKind>>(() => {
    try { return new Set(JSON.parse(readStored(GIZMO_KEY) ?? "[]") as EntityKind[]); } catch { return new Set(); }
  });
  const toggleGizmo = (kind: EntityKind) => setHiddenKinds((prev) => {
    const next = new Set(prev);
    if (next.has(kind)) next.delete(kind); else next.add(kind);
    writeStored(GIZMO_KEY, JSON.stringify([...next]));
    return next;
  });
  const toggleMarkers = useCallback(() => setShowMarkers((on) => { writeStored(MARKERS_KEY, on ? "off" : "on"); return !on; }), []);
  const log = useCallback((line: Line) => setLines((prev) => [...prev.slice(-49), line]), []);
  // Los ajustes de la aventura tienen su propio historial y su propio archivo.
  const [game, dispatchGame] = useReducer(editorReducer, null, () => initialEditor(GAME_SETTINGS as unknown as SceneDoc));
  const gameDoc = game.history.doc as unknown as GameSettings;
  const [lastEdited, setLastEdited] = useState<"scene" | "game">("scene");
  const [torch, setTorch] = useState(false);
  const loadedGame = useRef(false);
  useEffect(() => {
    if (loadedGame.current) return;
    let cancelled = false;
    fetch("/api/editor/game")
      .then(async (res) => (res.ok ? ((await res.json()) as { doc: SceneDoc; hash: string }) : null))
      .catch(() => null)
      .then((found) => {
        if (cancelled) return;
        loadedGame.current = true;
        if (found) dispatchGame({ type: "load", doc: found.doc, mode: "dev", hash: found.hash });
      });
    return () => { cancelled = true; };
  }, []);

  const doc = state.history.doc;
  const readonly = state.mode === "readonly" || playing;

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

  const saveScene = useCallback(async () => {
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
  const saveGame = useCallback(async () => {
    if (game.mode === "readonly") return;
    dispatchGame({ type: "saving" });
    try {
      const res = await fetch("/api/editor/game", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doc: game.history.doc, baseHash: game.hash }),
      });
      const body = (await res.json()) as { hash?: string; error?: string; issues?: { message: string }[] };
      if (res.ok && body.hash) {
        dispatchGame({ type: "saved", doc: game.history.doc, hash: body.hash });
        log({ level: "info", text: "Guardado layout/game.json (linterna y superficie de David)" });
        return;
      }
      const message = res.status === 409 ? "game.json cambió fuera del editor: recarga" : body.error ?? `Error ${res.status}`;
      dispatchGame({ type: "save-failed", message });
      log({ level: "error", text: message });
      for (const issue of body.issues ?? []) log({ level: "error", text: issue.message });
    } catch (error) {
      dispatchGame({ type: "save-failed", message: (error as Error).message });
    }
  }, [game, log]);
  /** Guarda lo que tenga cambios: la escena, los ajustes de la aventura o los dos. */
  const save = useCallback(async () => {
    if (saveBadge(state).symbol === "●") await saveScene();
    if (saveBadge(game).symbol === "●") await saveGame();
  }, [state, game, saveScene, saveGame]);
  // Deshacer y rehacer van al documento que se editó el último (la escena o los ajustes de la aventura).
  const undoTarget = lastEdited === "game" && (canUndo(game.history) || canRedo(game.history)) ? "game" : "scene";
  const history = undoTarget === "game" ? game.history : state.history;
  const undo = useCallback(() => (undoTarget === "game" ? dispatchGame : dispatch)({ type: "undo" }), [undoTarget]);
  const redo = useCallback(() => (undoTarget === "game" ? dispatchGame : dispatch)({ type: "redo" }), [undoTarget]);

  const togglePanel = useCallback((panel: PanelId) => setPanels((p) => {
    const next = { ...p, hidden: { ...p.hidden, [panel]: !p.hidden[panel] } };
    writeStored(PANELS_KEY, JSON.stringify(next));
    return next;
  }), []);

  // Avisar antes de cerrar con cambios sin guardar.
  const badge = combineBadges(saveBadge(state), saveBadge(game));
  useEffect(() => {
    if (badge.symbol !== "●") return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [badge.symbol]);

  const resize = (panel: PanelId) => (size: number) => setPanels((p) => ({ ...p, [panel]: clampPanel(panel, size) }));
  const commitPanels = () => setPanels((p) => { writeStored(PANELS_KEY, JSON.stringify(p)); return p; });

  const active = refOfKey(state.selection.active);
  const seal = useCallback(() => { dispatch({ type: "seal" }); dispatchGame({ type: "seal" }); }, []);
  const activeIsGlobal = active !== null && GLOBAL_KINDS.has(active.kind);
  // Arrastrar en una vista: un arrastre es un paso de deshacer (se cierra al soltar, `seal`).
  const onMove = useCallback((ref: EntityRef, position: GameVec3) => {
    dispatch({ type: "command", command: move(doc, ref, position), coalesce: `move:${ref.kind}:${ref.id}` });
    setLastEdited("scene");
  }, [doc]);
  // Un campo del inspector: los cambios seguidos del mismo campo, un paso.
  const onChange = useCallback((path: DocPath, value: unknown) => {
    // Etiqueta legible para deshacer: «intensity de desk-lamp».
    const name = [...path].reverse().find((k) => typeof k === "string") ?? "valor";
    const owner = state.selection.active?.slice(state.selection.active.indexOf(":") + 1);
    const label = `${value === undefined ? "Quitar" : "Cambiar"} ${name}${owner ? ` de ${owner}` : ""}`;
    // Lo de la aventura (linterna, superficie) va a su documento.
    const activeKey = state.selection.active;
    if (activeKey !== null && GLOBAL_KINDS.has(activeKey.slice(0, activeKey.indexOf(":")) as EntityKind)) {
      dispatchGame({ type: "command", command: setAt(game.history.doc, path, value, label), coalesce: `prop:${path.join(".")}` });
      setLastEdited("game");
      return;
    }
    dispatch({ type: "command", command: setAt(doc, path, value, label), coalesce: `prop:${path.join(".")}` });
    setLastEdited("scene");
  }, [doc, game.history.doc, state.selection.active]);
  const onSelect = useCallback((ref: EntityRef | null, additive: boolean) => dispatch({ type: "select", ref, additive }), []);
  const onSelectMany = useCallback((refs: EntityRef[], additive: boolean) => dispatch({ type: "select-many", refs, additive }), []);
  // Mover varias cosas (arrastre, flechas): un lote; los lotes seguidos con la misma clave se funden (un paso).
  const onMoveMany = useCallback((moves: Move[], key = "drag") => {
    if (!moves.length || readonly) return;
    const label = moves.length === 1 ? `Mover ${moves[0]!.ref.id}` : `Mover ${moves.length} elementos`;
    const ids = moves.map((m) => entityKey(m.ref)).join(",");
    dispatch({ type: "command", command: batch(doc, label, `${key}:${ids}`, moves.map((m) => (d) => move(d, m.ref, m.position))), coalesce: `${key}:${ids}` });
    setLastEdited("scene");
  }, [doc, readonly]);
  const onSet = useCallback((path: DocPath, value: unknown, label: string, coalesce: string) => {
    dispatch({ type: "command", command: setAt(doc, path, value, label), coalesce });
    setLastEdited("scene");
  }, [doc]);
  const onPolygon = useCallback((path: DocPath, value: unknown, label: string, coalesce?: string) => {
    dispatch({ type: "command", command: setAt(doc, path, value, label), coalesce });
    setLastEdited("scene");
  }, [doc]);
  // Lo que se puede duplicar o borrar: lo que está en una lista del documento (no el fondo, el suelo, la linterna…).
  const selectedRefs = state.selection.keys.map(refOfKey).filter((r): r is EntityRef => r !== null);
  const listRefs = selectedRefs.filter((r) => collectionPath(r.kind) !== undefined && !ALWAYS_VISIBLE.has(r.kind));
  const logicNow = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === doc.id);
  const withLogic = listRefs.find((r) => logicFor(logicNow, r.kind, r.id));
  const deleteBlocked = readonly ? "Solo lectura"
    : listRefs.length === 0 ? "Selecciona algo que se pueda borrar (luces, planos, hotspots…)"
    : withLogic ? `${withLogic.id} tiene lógica en scenes.ts (condiciones o verbos): bórrala allí antes`
    : listRefs.length < selectedRefs.length ? "El fondo, el suelo, la cámara y la linterna no se borran" : null;
  const addEntity = (templateId: string) => {
    if (readonly) return;
    const { ref, entity } = newEntity(doc, templateId, CONTEXT);
    dispatch({ type: "command", command: { ...add(doc, ref.kind, entity), label: `Añadir ${ref.id}` } });
    dispatch({ type: "select", ref, additive: false });
    setLastEdited("scene");
    log({ level: "info", text: `Añadido: ${ref.id} (${KIND_LABELS[ref.kind].toLowerCase()})` });
  };
  const duplicateSelection = () => {
    if (readonly || listRefs.length === 0) return;
    const copies: EntityRef[] = [];
    const command = batch(doc, listRefs.length === 1 ? `Duplicar ${listRefs[0]!.id}` : `Duplicar ${listRefs.length} elementos`, "duplicate",
      listRefs.map((r) => (d) => {
        const id = freeId(d, r.kind, r.id);
        copies.push({ kind: r.kind, id });
        return duplicate(d, r, id);
      }));
    dispatch({ type: "command", command });
    dispatch({ type: "select-many", refs: copies });
    setLastEdited("scene");
  };
  const deleteSelection = () => {
    if (deleteBlocked) { log({ level: "warn", text: deleteBlocked }); return; }
    const label = listRefs.length === 1 ? `Borrar ${listRefs[0]!.id}` : `Borrar ${listRefs.length} elementos`;
    dispatch({ type: "command", command: batch(doc, label, "delete", listRefs.map((r) => (d) => remove(d, r))) });
    setLastEdited("scene");
  };
  const reorderEntity = (ref: EntityRef, target: EntityRef) => {
    if (readonly) return;
    const list = (getIn(doc, collectionPath(ref.kind)!) as { id: string }[] | undefined) ?? [];
    const index = list.findIndex((e) => e.id === target.id);
    if (index < 0) return;
    dispatch({ type: "command", command: reorder(doc, ref, index) });
    setLastEdited("scene");
  };
  const selectAll = () => {
    const visible = placements(withoutHidden(doc, new Set(readLayers(doc.id).hidden))).filter((p) => !hiddenKinds.has(p.ref.kind));
    dispatch({ type: "select-many", refs: visible.map((p) => p.ref) });
  };
  // F: encuadrar lo seleccionado (sus tiradores y los vértices de sus polígonos); sin selección, la escena entera.
  const frameSelection = () => {
    const keys = new Set(state.selection.keys);
    const points = [
      ...placements(doc).filter((p) => keys.has(p.key)).map(handlePixel),
      ...editablePolygons(doc, state.selection.active).flatMap((poly) => poly.points.map((p) => polygonPixel(poly, p))),
    ];
    if (!points.length) { setZoomView({ sceneId: doc.id, view: FIT_VIEW }); return; }
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    setFocusBox((prev) => ({ box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], nonce: (prev?.nonce ?? 0) + 1 }));
  };
  const nudge = (delta: [number, number]) => {
    const locked = new Set(readLayers(doc.id).locked);
    const list = placements(doc).filter((p) => state.selection.keys.includes(p.key) && !locked.has(p.key));
    onMoveMany(moveByPixels(list, delta).map(({ placement, position }) => ({ ref: placement.ref, position })), "nudge");
  };
  // Un único mapa de atajos (`editor-model/keymap`); al escribir en un campo solo vale guardar.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const shortcut = matchShortcut(event);
      if (!shortcut) return;
      const target = event.target as HTMLElement | null;
      if (!shortcutAllowed(shortcut, { tag: target?.tagName, editable: target?.isContentEditable })) return;
      // Jugando, el teclado es del juego: solo Jugar/Parar y los paneles.
      if (playing && !["help", "play", "toggle-outliner", "toggle-inspector", "toggle-console"].includes(shortcut.id)) return;
      event.preventDefault();
      const focus = (region: "outliner" | "viewports" | "inspector" | "console") => document.getElementById(`editor-${region}`)?.focus();
      switch (shortcut.id) {
        case "undo": undo(); break;
        case "redo": redo(); break;
        case "save": void save(); break;
        case "focus-outliner": focus("outliner"); break;
        case "focus-viewports": focus("viewports"); break;
        case "focus-inspector": focus("inspector"); break;
        case "focus-console": focus("console"); break;
        case "toggle-outliner": togglePanel("outliner"); break;
        case "toggle-inspector": togglePanel("inspector"); break;
        case "toggle-console": togglePanel("console"); break;
        case "toggle-markers": toggleMarkers(); break;
        case "help": setHelp((on) => !on); break;
        case "play": setPlaying((on) => !on); break;
        case "frame-selection": frameSelection(); break;
        case "reset-view": setZoomView({ sceneId: doc.id, view: FIT_VIEW }); break;
        case "tool-select": setTool("select"); break;
        case "tool-move": setTool("move"); break;
        case "duplicate": duplicateSelection(); break;
        case "delete": deleteSelection(); break;
        case "select-all": selectAll(); break;
        case "deselect": dispatch({ type: "select", ref: null }); break;
        default:
          if (NUDGE[shortcut.id]) nudge(NUDGE[shortcut.id]!);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });



  const logic = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === doc.id);
  const issues = useMemo(() => (logic ? validateLayout(logic, doc) : []), [logic, doc]);
  // Validación en vivo (21.14): todo el contenido con esta escena como está ahora; sin bloquear al arrastrar.
  const deferredDoc = useDeferredValue(doc);
  const contentIssues = useMemo<ContentIssue[]>(() => {
    const sceneLogic = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === deferredDoc.id);
    if (!sceneLogic) return [];
    try {
      const scenes = ADVENTURE_CONTENT.scenes.map((s) => (s.id === deferredDoc.id ? sceneFromLayout(sceneLogic, deferredDoc) : s));
      return sceneIssues(validateContent({ ...ADVENTURE_CONTENT, scenes }), deferredDoc.id);
    } catch (error) {
      return [{ severity: "error", code: "editor", where: `scene:${deferredDoc.id}`, message: (error as Error).message }];
    }
  }, [deferredDoc]);
  const errorCount = contentIssues.filter((i) => i.severity === "error").length;
  const currentPresets = presets.sceneId === doc.id ? presets.list : (() => {
    try { return JSON.parse(readStored(`pointclick.editor.v1.story.${doc.id}`) ?? "[]") as { name: string; flags: Record<string, boolean> }[]; } catch { return []; }
  })();
  const savePresets = (list: typeof currentPresets) => {
    setPresets({ sceneId: doc.id, list });
    writeStored(`pointclick.editor.v1.story.${doc.id}`, JSON.stringify(list));
  };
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

  const undoLabel = history.past.at(-1)?.label;
  const redoLabel = history.future[0]?.label;
  const globals = useMemo(() => GLOBALS(doc.id), [doc.id]);
  const view = zoomView.sceneId === doc.id ? zoomView.view : FIT_VIEW;
  // Dónde aparece David al entrar por las salidas de las otras escenas que llevan a esta.
  const arrivals = useMemo<Arrival[]>(() => {
    const space = sceneSpace();
    return LAYOUT_SCENE_IDS.filter((id) => id !== doc.id).flatMap((id) => (loadLayout(id).transitions ?? [])
      .filter((t) => t.targetSceneId === doc.id && t.spawnPosition)
      .map((t) => ({ label: `${SCENE_LABELS[id] ?? id} (${t.id})`, pixel: space.toPixels(t.spawnPosition!, "body").px })));
  }, [doc.id]);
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
      <datalist id="editor-assets">{assets.map((a) => <option key={a} value={a} />)}</datalist>
      <header className={styles.toolbar} data-dev={process.env.NODE_ENV === "development" || undefined}>
        <strong className={styles.brand}>Editor</strong>
        <label className={styles.tool}>
          <span>Escena</span>
          <select value={sceneId} onChange={(e) => { setSceneId(e.target.value); setLayers({ sceneId: e.target.value, ...readLayers(e.target.value) }); }} data-testid="editor-scene">
            {LAYOUT_SCENE_IDS.map((id) => <option key={id} value={id}>{SCENE_LABELS[id] ?? id}</option>)}
          </select>
        </label>
        <div className={styles.segmented} role="group" aria-label="Modo">
          <button type="button" aria-pressed={!playing} onClick={() => setPlaying(false)} data-testid="mode-edit">Editar</button>
          <button type="button" aria-pressed={playing} onClick={() => setPlaying((on) => !on)} data-testid="mode-play"
            className={`${styles.toolButton} ${playing ? styles.playing : ""}`} title="Jugar la escena tal como está (Ctrl+P); al parar, vuelve a la edición">
            <Icon name="play" /> {playing ? "Parar" : "Jugar"}
          </button>
        </div>
        <div className={styles.toolGroup}>
          <button type="button" disabled={!canUndo(history)} onClick={undo}
            title={`Deshacer (${shortcutKeys("undo")})`} data-testid="editor-undo">
            <Icon name="undo" /> {undoLabel ?? "Deshacer"}
          </button>
          <button type="button" disabled={!canRedo(history)} onClick={redo}
            title={`Rehacer (${shortcutKeys("redo")})`} data-testid="editor-redo">
            <Icon name="redo" /> {redoLabel ?? "Rehacer"}
          </button>
        </div>
        <div className={styles.segmented} role="group" aria-label="Vistas">
          {(["game", "split", "3d"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={views === v} onClick={() => chooseViews(v)} data-testid={`views-${v}`}>
              {{ game: "Juego", split: "Juego + 3D", "3d": "3D" }[v]}
            </button>
          ))}
        </div>
        <details className={styles.flags}>
          <summary>Historia{Object.values(flags).some(Boolean) ? " ●" : ""}</summary>
          <div className={styles.flagsMenu}>
            <p className={styles.hint}>Flags de esta escena: lo que se ve con cada estado (la puerta reparada, la noche…).</p>
            {currentPresets.length > 0 && (
              <div className={styles.presets} data-testid="story-presets">
                {currentPresets.map((p) => (
                  <span key={p.name} className={styles.preset}>
                    <button type="button" onClick={() => setFlags(p.flags)} data-testid={`preset-${p.name}`}>{p.name}</button>
                    <button type="button" aria-label={`Borrar el estado ${p.name}`} onClick={() => savePresets(currentPresets.filter((x) => x.name !== p.name))}><Icon name="trash" size={12} /></button>
                  </span>
                ))}
              </div>
            )}
            <form className={styles.presetForm} onSubmit={(e) => {
              e.preventDefault();
              const name = presetName.trim();
              if (!name) return;
              savePresets([...currentPresets.filter((x) => x.name !== name), { name, flags: { ...flags } }]);
              setPresetName("");
            }}>
              <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="Nombre del estado" aria-label="Nombre del estado" data-testid="preset-name" />
              <button type="submit" data-testid="preset-save">Guardar estado</button>
              <button type="button" onClick={() => setFlags({})}>Limpiar</button>
            </form>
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
        <button type="button" className={styles.iconButton} onClick={() => setHelp(true)} aria-label="Ayuda" title="Atajos y gestos (F1)" data-testid="open-help">?</button>
        <div className={styles.save}>
          <span className={styles.badge} data-status={badge.symbol} title={badge.text} data-testid="editor-save-status">{badge.symbol}</span>
          <span className={styles.saveText}>{badge.text}</span>
          <button type="button" disabled={readonly || badge.symbol !== "●"} onClick={() => void save()}
            title={`Guardar en el repo (${shortcutKeys("save")})`} data-testid="editor-save" className={styles.toolButton}><Icon name="save" /> Guardar</button>
        </div>
      </header>

      {help && (
        <div className={styles.helpBackdrop} onClick={() => setHelp(false)} role="presentation">
          <div className={styles.help} role="dialog" aria-label="Atajos y gestos" onClick={(e) => e.stopPropagation()} data-testid="help">
            <h2>Atajos y gestos</h2>
            <div className={styles.helpColumns}>
              <dl>
                {SHORTCUTS.filter((s) => !s.id.startsWith("nudge-") || s.id === "nudge-left" || s.id === "nudge-left-far").map((s) => (
                  <div key={s.id}><dt>{s.keys.map(keyLabel).join(" · ")}</dt><dd>{s.id === "nudge-left" ? "Mover 1 px (flechas)" : s.id === "nudge-left-far" ? "Mover 10 px (Mayús + flechas)" : s.label}</dd></div>
                ))}
              </dl>
              <dl>
                <div><dt>Clic · Mayús/Ctrl+clic</dt><dd>Seleccionar · añadir o quitar de la selección</dd></div>
                <div><dt>Arrastrar en vacío</dt><dd>Seleccionar con un recuadro</dd></div>
                <div><dt>Arrastrar un elemento</dt><dd>Mover la selección (Mayús: un eje; Ctrl: imán 10 px)</dd></div>
                <div><dt>Tiradores amarillos</dt><dd>Tamaño, radio, dirección, esquinas, acercamiento, filas de escala</dd></div>
                <div><dt>Vértices</dt><dd>Arrastrar · doble clic añade · clic derecho quita</dd></div>
                <div><dt>Rueda · espacio o botón central</dt><dd>Zoom · desplazar la vista</dd></div>
                <div><dt>Jerarquía</dt><dd>Arrastrar para reordenar · clic derecho, menú · ojo y candado</dd></div>
                <div><dt>Vista 3D</dt><dd>Arrastrar gira · rueda acerca · flechas de colores mueven lo activo</dd></div>
              </dl>
            </div>
            <button type="button" onClick={() => setHelp(false)}>Cerrar</button>
          </div>
        </div>
      )}
      <main className={styles.main} style={grid}>
        {!panels.hidden.outliner && (
          <>
            <section id="editor-outliner" tabIndex={-1} className={styles.panelOutliner} aria-label="Jerarquía">
              <h2 className={styles.panelTitle}>Jerarquía</h2>
              <Outliner doc={doc} globals={globals} selection={state.selection} hidden={hidden} locked={locked} onSelect={onSelect}
                onToggleHidden={(keys) => updateLayers("hidden", keys)} onToggleLocked={(keys) => updateLayers("locked", keys)}
                actions={{ onAdd: addEntity, onDuplicate: duplicateSelection, onDelete: deleteSelection, onReorder: reorderEntity, deleteBlocked, canDuplicate: !readonly && listRefs.length > 0 }} />
            </section>
            <Splitter label="Ancho de la jerarquía" area="so" orientation="vertical" value={panels.outliner} direction={1} onResize={resize("outliner")} onCommit={commitPanels} />
          </>
        )}
        <section id="editor-viewports" tabIndex={-1} className={styles.viewports} aria-label="Vistas">
          <div className={styles.viewToolbar} role="toolbar" aria-label="Herramientas de la vista">
            <div className={styles.segmented} role="group" aria-label="Herramienta">
              <button type="button" className={styles.toolButton} aria-pressed={tool === "select"} onClick={() => setTool("select")}
                title="Seleccionar (Q): clic, Mayús+clic, o arrastra en vacío para un recuadro" data-testid="tool-select">
                <Icon name="cursor" /><span>Seleccionar</span>
              </button>
              <button type="button" className={styles.toolButton} aria-pressed={tool === "move"} onClick={() => setTool("move")}
                title="Mover (W o G): arrastra en cualquier punto para mover la selección; flechas, 1 px; Mayús+flechas, 10 px" data-testid="tool-move">
                <Icon name="move" /><span>Mover</span>
              </button>
            </div>
            <button type="button" className={styles.toolButton} onClick={duplicateSelection} disabled={readonly || listRefs.length === 0} title="Duplicar (Ctrl+D)">
              <Icon name="duplicate" /><span>Duplicar</span>
            </button>
            <button type="button" className={styles.toolButton} onClick={deleteSelection} disabled={deleteBlocked !== null} title={deleteBlocked ?? "Borrar (Supr)"}>
              <Icon name="trash" /><span>Borrar</span>
            </button>
            <span className={styles.toolSeparator} />
            <button type="button" className={styles.toolButton} aria-pressed={torch} onClick={() => setTorch((on) => !on)} data-testid="toggle-torch"
              title="Encender la linterna de David en la vista (sus ajustes, en la jerarquía: Linterna)">
              <Icon name="torch" /><span>Linterna</span>
            </button>
            <button type="button" className={styles.toolButton} aria-pressed={showMarkers} onClick={toggleMarkers} data-testid="toggle-markers"
              title={`Mostrar u ocultar todos los marcadores (${shortcutKeys("toggle-markers")})`} aria-label="Marcadores visibles">
              <Icon name={showMarkers ? "eye" : "eyeOff"} />
            </button>
            <details className={styles.flags}>
              <summary className={styles.toolButton} title="Qué marcadores se ven (M los oculta todos)" data-testid="gizmos-menu">
                <Icon name={showMarkers ? "eye" : "eyeOff"} /><span>Marcadores</span><Icon name="chevron" size={12} />
              </summary>
              <div className={styles.flagsMenu}>
                <label><input type="checkbox" checked={showMarkers} onChange={toggleMarkers} data-testid="toggle-markers-check" /> <strong>Todos (M)</strong></label>
                {GIZMO_KINDS.map((kind) => (
                  <label key={kind}>
                    <input type="checkbox" checked={!hiddenKinds.has(kind)} disabled={!showMarkers} onChange={() => toggleGizmo(kind)} data-testid={`gizmo-${kind}`} />
                    <span className={styles.swatch} style={{ background: MARKER_COLORS[kind] }} /> {KIND_LABELS[kind]}
                  </label>
                ))}
              </div>
            </details>
            <span className={styles.viewHint}>
              {state.selection.keys.length > 1 ? `${state.selection.keys.length} seleccionados · ` : ""}
              {tool === "select" ? "Arrastra en vacío para seleccionar con un recuadro" : "Arrastra para mover la selección"}
              {" · rueda: zoom · espacio o botón central: desplazar · F: encuadrar · Inicio: todo"}
              {active && ["ground", "plane", "shadow-wall"].includes(active.kind) ? " · vértices: arrastra, doble clic añade, clic derecho quita" : ""}
            </span>
          </div>
          <div className={styles.viewGrid} data-views={views}>
            {views !== "3d" && preview && (
              <div className={styles.viewport}>
                <span className={styles.viewLabel}>Juego · {{ low: "baja", medium: "media", high: "alta" }[quality]}</span>
                <ZoomFrame view={view} onView={(v) => setZoomView({ sceneId: doc.id, view: v })} focus={focusBox}>
                  <GameView play={playing} scene={preview} flags={flags} quality={quality} playerLight={gameDoc.playerLight} surface={gameDoc.characterSurface} torch={torch} />
                  {!playing && <Markers doc={visibleDoc} visible={showMarkers} tool={tool} zoom={view.zoom} arrivals={arrivals} onSet={onSet} hiddenKinds={hiddenKinds} selected={selected} active={state.selection.active}
                    locked={locked} onSelect={onSelect} onSelectMany={onSelectMany} onMoveMany={onMoveMany} onPolygon={onPolygon} onEndMove={seal} />}
                </ZoomFrame>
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
              <Inspector logic={active ? logicFor(logicNow, active.kind, active.id) : undefined} doc={activeIsGlobal ? (gameDoc as unknown as SceneDoc) : doc} active={active} readonly={activeIsGlobal ? game.mode === "readonly" : readonly} onChange={onChange} onEndEdit={seal} />
            </section>
          </>
        )}
        {!panels.hidden.console && (
          <>
            <Splitter label="Alto de la consola" area="sc" orientation="horizontal" value={panels.console} direction={-1} onResize={resize("console")} onCommit={commitPanels} />
            <section id="editor-console" tabIndex={-1} className={styles.panelConsole} aria-label="Consola">
              <h2 className={styles.panelTitle}>Consola <span data-testid="console-summary">{errorCount ? `${errorCount} errores · ` : ""}{contentIssues.length + issues.length - errorCount} avisos</span></h2>
              <ul className={styles.lines} data-testid="editor-console">
                {issues.map((issue) => <li key={issue.message} data-level="warn">{issue.message}</li>)}
                {contentIssues.map((issue, i) => {
                  const target = issueTarget(issue, doc.id);
                  return (
                    <li key={`${issue.where}:${i}`} data-level={issue.severity === "error" ? "error" : "warn"}>
                      {target ? (
                        <button type="button" className={styles.issueLink} data-testid="console-issue"
                          onClick={() => { dispatch({ type: "select", ref: target }); }}>
                          {issue.message} <small>{issue.where}</small>
                        </button>
                      ) : <>{issue.message} <small>{issue.where}</small></>}
                    </li>
                  );
                })}
                {lines.map((line, i) => <li key={i} data-level={line.level}>{line.text}</li>)}
              </ul>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
