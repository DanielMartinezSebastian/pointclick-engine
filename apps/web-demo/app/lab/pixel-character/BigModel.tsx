"use client";

// What a big model needs: its size and its origin, what it is made of, the views that are kept, and a picture in pieces.
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { gridFor, inner, joined, MOST_SECTIONS, newView, packPictures, readViews, sections, slug, type Layer, type PixelStudio, type SavedView, type Settings } from "@pointclick-engine/engine-studio/pixel";
import styles from "./studio.module.css";

/** What the model measures, in the units of the view, and how many times bigger than usual it is. */
export type Body = { size: readonly [number, number, number]; big: number };
type Tool = () => PixelStudio | null;
const SIZINGS: Record<Settings["sizing"], string> = { fit: "Ajustado a la vista", real: "El de su archivo", own: "A medida" };
const TURNS = [0, 90, 180, -90], tidy = (n: number) => n.toLocaleString("es", { maximumFractionDigits: n < 10 ? 2 : 0 });
const HEAVY = 1_500_000, SHOWN = 60, MARGIN = 4;

/** A number that is taken when it is finished writing. */
function Measure({ label, value, min, max, take }: { label: string; value: number; min: number; max: number; take: (n: number) => void }) {
  return <label>{label}<input key={value} type="number" step="any" aria-label={label} min={min} max={max} defaultValue={value} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
    onBlur={(e) => { const n = Number(e.target.value); if (e.target.value && Number.isFinite(n) && n >= min && n <= max) { if (n !== value) take(n); } else e.target.value = String(value); }} /></label>;
}

export function SizePanel({ settings, body, triangles, onChange }: { settings: Settings; body: Body; triangles: number; /** `refit`: the camera has to look for it again. */ onChange: (change: Partial<Settings>, refit: boolean) => void }) {
  const moved = settings.originX !== 0 || settings.originY !== 0 || settings.originZ !== 0;
  return <>
    <label>Tamaño del modelo<select aria-label="Tamaño del modelo" value={settings.sizing} onChange={(e) => onChange({ sizing: e.target.value as Settings["sizing"], ...(e.target.value === "own" ? { tallUnits: Math.max(.01, Math.round(body.size[1] * 100) / 100) } : {}), originX: 0, originY: 0, originZ: 0 }, true)}>{Object.entries(SIZINGS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
    {settings.sizing === "own" && <Measure label="Alto, en unidades" value={settings.tallUnits} min={.01} max={1000} take={(tallUnits) => onChange({ tallUnits }, true)} />}
    <p className={styles.hint}>Mide {tidy(body.size[0])} × {tidy(body.size[1])} × {tidy(body.size[2])} (ancho, alto, fondo).{triangles > HEAVY ? ` Tiene ${triangles.toLocaleString("es")} triángulos: mientras te mueves se dibuja más basto, y fino al parar.` : ""}</p>
    <div className={styles.pair}>{([["leanX", "Tumbar hacia delante"], ["leanZ", "Tumbar de lado"]] as const).map(([key, label]) => <label key={key}>{label}<select aria-label={label} value={settings[key]} onChange={(e) => onChange({ [key]: Number(e.target.value), originX: 0, originY: 0, originZ: 0 }, true)}>{TURNS.map((n) => <option key={n} value={n}>{n}°</option>)}</select></label>)}</div>
    <div className={styles.actions}><button onClick={() => onChange({ originX: settings.originX + settings.targetX, originY: settings.originY + settings.targetY, originZ: settings.originZ + settings.targetZ, targetX: 0, targetY: 0, targetZ: 0 }, false)}>Origen en el centro de la vista</button><button disabled={!moved} onClick={() => onChange({ originX: 0, originY: 0, originZ: 0, targetX: settings.targetX + settings.originX, targetY: settings.targetY + settings.originY, targetZ: settings.targetZ + settings.originZ }, false)}>Origen en el suelo</button></div>
    <p className={styles.hint}>El origen es el punto que se apoya en el suelo del juego y sobre el que gira.</p>
  </>;
}

export function PartsPanel({ tool, onChange }: { tool: Tool; onChange: () => void }) {
  const [parts, setParts] = useState(() => tool()?.parts() ?? []), [wanted, setWanted] = useState("");
  const hide = (hidden: (id: number, now: boolean) => boolean) => { tool()?.hide(new Set(parts.filter((p) => hidden(p.id, p.hidden)).map((p) => p.id))); setParts(tool()?.parts() ?? []); onChange(); };
  const found = parts.filter(({ name }) => name.toLowerCase().includes(wanted.trim().toLowerCase())), gone = parts.filter((p) => p.hidden).length;
  if (parts.length < 2) return <p className={styles.hint}>Este modelo es de una sola pieza.</p>;
  return <>
    <label>Buscar entre {parts.length} piezas<input type="search" aria-label="Buscar una pieza" value={wanted} onChange={(e) => setWanted(e.target.value)} /></label>
    <ul className={styles.parts} aria-label="Piezas del modelo">{found.slice(0, SHOWN).map((part) => <li key={part.id}>
      <label className={styles.check}><input type="checkbox" checked={!part.hidden} onChange={(e) => hide((id, now) => (id === part.id ? !e.target.checked : now))} /> <span title={part.name}>{part.name}</span></label>
      <small>{part.triangles.toLocaleString("es")}</small><button aria-label={`Solo ${part.name}`} onClick={() => hide((id) => id !== part.id)}>Solo</button>
    </li>)}</ul>
    {found.length > SHOWN && <p className={styles.hint}>Y {found.length - SHOWN} más: busca por su nombre.</p>}
    <div className={styles.actions}><button disabled={!gone} onClick={() => hide(() => false)}>Verlas todas</button><button disabled={!wanted || !found.length} onClick={() => { const ids = new Set(found.map((p) => p.id)); hide((id, now) => now || ids.has(id)); }}>Ocultar las encontradas</button></div>
    <p className={styles.hint}>Una pieza oculta tampoco da sombra: sin el techo, entra la luz.</p>
  </>;
}

export function ViewsPanel({ tool, settings, setSettings, name, frame, layers, run, save }: {
  tool: Tool; settings: Settings; setSettings: Dispatch<SetStateAction<Settings>>; name: string; /** The moment of its animation that is seen. */ frame: number; layers: readonly Layer[];
  /** Does something slow, telling how it goes. */ run: (what: (tell: (text: string) => Promise<void>) => Promise<string>) => Promise<void>; save: (data: Uint8Array, name: string) => void;
}) {
  const key = `pixel-lab-views:${name}`, id = slug(name) || "modelo";
  const [views, setViews] = useState<SavedView[]>([]), [columns, setColumns] = useState(2), [rows, setRows] = useState(1);
  useEffect(() => { let kept: string | null = null; try { kept = localStorage.getItem(key); } catch { /* Nothing was kept. */ } const list = readViews(kept); queueMicrotask(() => setViews(list)); }, [key]);
  const keep = (list: SavedView[]) => { setViews(list); try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* They last as long as the page. */ } };
  const wanted = layers.length ? layers : (["final"] as const), called = (base: string, layer: Layer) => (layer === "final" ? base : `${base}-${layer}`), pause = () => new Promise<void>((r) => setTimeout(r));

  const drawViews = () => run(async (tell) => {
    const studio = tool()!, pictures = [];
    for (const [i, view] of views.entries()) { await tell(`Dibujando ${view.name}, ${i + 1} de ${views.length}…`); const drawn = studio.frame(frame, { ...settings, ...view.camera }); for (const layer of wanted) pictures.push({ name: called(view.id, layer), picture: inner(drawn, layer, 0) }); }
    save(await packPictures(pictures, { name: "views.json", data: { model: name, layers: wanted, views: views.map((view) => ({ ...view, file: `${view.id}.png` })) } }), `${id}-views.zip`);
    return `Guardadas ${views.length} vistas, con los mismos colores y la misma luz.`;
  });
  const cover = () => {
    const studio = tool(); if (!studio) return; const { width, height, ...target } = studio.bounds(settings), grid = gridFor(settings, { width, height });
    setSettings((s) => ({ ...s, ...target })); setColumns(Math.min(64, grid.columns)); setRows(Math.min(64, grid.rows));
  };
  const drawSections = () => run(async (tell) => {
    const studio = tool()!, list = sections(settings, { columns, rows }, MARGIN), pieces: Record<string, { picture: ReturnType<typeof inner>; at: [number, number] }[]> = {}, pictures = [];
    for (const [i, section] of list.entries()) {
      await tell(`Dibujando la sección ${i + 1} de ${list.length}…`); const drawn = studio.frame(frame, { ...settings, ...section.camera }, settings.angle, undefined, section.at); await pause();
      for (const layer of wanted) { const picture = inner(drawn, layer, MARGIN); pictures.push({ name: called(`${id}-${section.column}-${section.row}`, layer), picture }); (pieces[layer] ??= []).push({ picture, at: section.at }); }
    }
    const tall = settings.height || settings.size, whole = columns * settings.size <= 8192 && rows * tall <= 8192;
    if (whole) for (const layer of wanted) pictures.push({ name: called(id, layer), picture: joined(pieces[layer]!) });
    save(await packPictures(pictures, { name: "sections.json", data: { model: name, layers: wanted, columns, rows, width: columns * settings.size, height: rows * tall, unitsPerPixel: settings.span / settings.size, ...(whole ? { whole: `${id}.png` } : {}), sections: list.map(({ column, row, at }) => ({ file: `${id}-${column}-${row}.png`, column, row, x: at[0], y: at[1], width: settings.size, height: tall })) } }), `${id}-sections.zip`);
    return `Guardadas ${list.length} secciones que encajan: ${columns * settings.size} × ${rows * tall} píxeles en total.`;
  });

  return <>
    <div className={styles.actions}><button onClick={() => keep([...views, newView(views, settings)])}>Guardar esta vista</button><button disabled={!views.length} onClick={() => void drawViews()}>Dibujarlas todas</button></div>
    {views.length > 0 && <ul className={styles.parts} aria-label="Vistas guardadas">{views.map((view) => <li key={view.id}>
      <input aria-label={`Nombre de ${view.name}`} defaultValue={view.name} onBlur={(e) => { const next = e.target.value.trim(); if (next && next !== view.name) keep(views.map((v) => (v.id === view.id ? { ...newView(views.filter((o) => o.id !== v.id), settings, next), camera: v.camera } : v))); else e.target.value = view.name; }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      <button aria-label={`Ir a ${view.name}`} onClick={() => setSettings((s) => ({ ...s, ...view.camera }))}>Ir</button><button aria-label={`Borrar ${view.name}`} onClick={() => keep(views.filter((v) => v.id !== view.id))}>×</button>
    </li>)}</ul>}
    <p className={styles.sub}>Por secciones</p>
    <div className={styles.pair}><Measure label="Columnas de secciones" value={columns} min={1} max={64} take={(n) => setColumns(Math.round(n))} /><Measure label="Filas de secciones" value={rows} min={1} max={64} take={(n) => setRows(Math.round(n))} /></div>
    <p className={styles.hint}>{columns * rows} {columns * rows === 1 ? "pieza" : "piezas"} de {settings.size} × {settings.height || settings.size}, alrededor de lo que ves. En total, {columns * settings.size} × {rows * (settings.height || settings.size)} píxeles.{settings.pattern === "floyd" && settings.dither ? " La trama «Floyd» no encaja entre piezas: usa otra." : ""}</p>
    <div className={styles.actions}><button onClick={cover}>Cubrir el modelo</button><button disabled={columns * rows > MOST_SECTIONS} onClick={() => void drawSections()}>Dibujar las secciones</button></div>
    <p className={styles.hint}>Cada una se guarda con las capas marcadas en «Exportar». Elige antes la paleta: es la misma para todas.</p>
  </>;
}
