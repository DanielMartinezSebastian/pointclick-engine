"use client";
// A work table: panels with tabs at both sides, and what is worked on in the middle, that nothing covers. Any panel can be let loose, as a window. The editor of a game and the sprite lab share it.
import { useEffect, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Window } from "./Window";

export type Side = "left" | "right";
/** `spot`: `left/0` is the upper half of the left side, and `left/1`, the lower one. */
export type Spot = `${Side}/${0 | 1}`;
export interface Panel { id: string; title: string; spot: Spot; render: () => ReactNode; /** Where it is let loose the first time; from the right and from the bottom, if they are negative. */ at?: [number, number] }
export interface Layout {
  /** The panel that is seen in each half; `null`, it is folded. */
  tabs: Partial<Record<Spot, string | null>>;
  /** Sides that are put away. */
  away: readonly Side[];
  width: Record<Side, number>;
  /** What part of each side the upper half takes. */
  split: Record<Side, number>;
  /** Those that go loose. */
  loose: readonly string[];
  /** How big the letters of the panels are; 1, as they are. */
  text: number;
}
const START: Layout = { tabs: {}, away: [], width: { left: 290, right: 300 }, split: { left: 0.5, right: 0.5 }, loose: [], text: 1 }, NARROW = 180, /** What is always left for what is worked on. */ MIDDLE = 300;

export interface LayoutStore { get(): Layout; set(patch: Partial<Layout>): void; subscribe(tell: () => void): () => void; /** Puts a panel in sight, or away. */ show(panel: Pick<Panel, "id" | "spot">, on: boolean): void; seen(panel: Pick<Panel, "id" | "spot">, first?: string): boolean; reset(): void }
/** The arrangement is remembered in this browser, by its name. */
export function createLayout(name: string, first: Partial<Layout> = {}): LayoutStore {
  const key = `pce-studio:${name}`, listeners = new Set<() => void>(), begin: Layout = { ...START, ...first }; let now = begin;
  try { const kept = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Layout> | null; if (kept) now = { ...begin, ...kept, width: { ...begin.width, ...kept.width }, split: { ...begin.split, ...kept.split } }; } catch { /* A private window, or none at all. */ }
  const store: LayoutStore = {
    get: () => now,
    set(patch) { now = { ...now, ...patch }; try { localStorage.setItem(key, JSON.stringify(now)); } catch { /* It lasts as long as the page. */ } listeners.forEach((tell) => tell()); },
    subscribe(tell) { listeners.add(tell); return () => { listeners.delete(tell); }; },
    show({ id, spot }, on) { const side = spot.split("/")[0] as Side; if (now.loose.includes(id)) { if (!on) store.set({ loose: now.loose.filter((one) => one !== id), tabs: { ...now.tabs, [spot]: null } }); return; } store.set({ tabs: { ...now.tabs, [spot]: on ? id : null }, away: on ? now.away.filter((one) => one !== side) : now.away }); },
    seen: ({ id, spot }, first) => now.loose.includes(id) || (!now.away.includes(spot.split("/")[0] as Side) && (now.tabs[spot] === undefined ? first === id : now.tabs[spot] === id)),
    reset: () => store.set(begin),
  };
  return store;
}
export const useLayout = (store: LayoutStore): Layout => useSyncExternalStore(store.subscribe, store.get, () => START);
const listenPage = (tell: () => void) => { window.addEventListener("resize", tell); return () => window.removeEventListener("resize", tell); };
/** How wide the page is, now. */
export const usePage = (): number => useSyncExternalStore(listenPage, () => window.innerWidth, () => 1280);
/** What each side takes of the page now. In a small page they make room, whatever they were given in a bigger one. */
export const sidesOf = (layout: Layout, panels: readonly Panel[], page = typeof innerWidth === "undefined" ? 1280 : innerWidth): Record<Side, number> => { const wide = (side: Side) => (!layout.away.includes(side) && panels.some(({ id, spot }) => spot.startsWith(side) && !layout.loose.includes(id)) ? layout.width[side] : 0); const left = wide("left"), right = wide("right"), k = Math.min(1, Math.max(1, page - MIDDLE) / Math.max(1, left + right)), fit = (n: number) => (n ? Math.max(Math.min(NARROW, n), Math.floor(n * k)) : 0); return { left: fit(left), right: fit(right) }; };
/** What does not fit is read by leaving the mouse on it. */
function tellWhole(e: Event): void {
  const node = (e.target as Element | null)?.closest?.<HTMLElement>("select, button, span, small, summary, b, h2, h3, label, output"); if (!node || (node.title && node.dataset.whole === undefined)) return; const select = node instanceof HTMLSelectElement;
  if (select || node.scrollWidth > node.clientWidth + 1) { node.title = (select ? node.selectedOptions[0]?.textContent : node.textContent)?.trim() ?? ""; node.dataset.whole = ""; } else if (node.dataset.whole !== undefined) { node.removeAttribute("title"); delete node.dataset.whole; }
}

export interface WorkspaceWords { fold: string; unfold: string; close: string; loose: string; dock: string; side: string; /** What an edge is for. */ size?: string }
export function Workspace({ store, panels, top, words }: { store: LayoutStore; panels: readonly Panel[]; /** Pixels that a bar takes above. */ top: number; words: WorkspaceWords }) {
  const layout = useLayout(store), page = usePage(), sides = sidesOf(layout, panels, page), { text } = layout;
  const widen = (side: Side, wanted: number) => { const other = sides[side === "left" ? "right" : "left"]; store.set({ width: { ...store.get().width, [side]: Math.round(Math.min(page - other - MIDDLE, Math.max(NARROW, wanted))) } }); }, share = (side: Side, part: number) => store.set({ split: { ...store.get().split, [side]: Math.min(0.88, Math.max(0.12, part)) } });
  /** An edge that is dragged. */
  const drag = (from: ReactPointerEvent, move: (dx: number, dy: number) => void) => {
    from.preventDefault(); const node = from.currentTarget as HTMLElement, { clientX, clientY, pointerId } = from; node.setPointerCapture(pointerId);
    const go = (e: PointerEvent) => move(e.clientX - clientX, e.clientY - clientY), stop = () => { node.removeEventListener("pointermove", go); node.removeEventListener("pointerup", stop); node.removeEventListener("pointercancel", stop); };
    node.addEventListener("pointermove", go); node.addEventListener("pointerup", stop); node.addEventListener("pointercancel", stop);
  };
  const half = (spot: Spot, height: string) => {
    const here = panels.filter((panel) => panel.spot === spot && !layout.loose.includes(panel.id)); if (!here.length) return null;
    const asked = layout.tabs[spot], shown = asked === null ? undefined : here.find(({ id }) => id === asked) ?? here[0];
    return <section key={spot} className="pce-dock-half" data-spot={spot} data-folded={shown ? undefined : ""} style={shown ? { flex: `${height} 1 0` } : undefined}>
      <header style={text === 1 ? undefined : { zoom: text }} role="tablist" aria-label={`${words.side} ${spot}`}>
        {here.map(({ id, title }) => <button key={id} type="button" role="tab" id={`pce-tab-${id}`} aria-selected={shown?.id === id} aria-controls={`pce-panel-${id}`} data-tab={id} onClick={() => store.set({ tabs: { ...layout.tabs, [spot]: shown?.id === id ? null : id } })}>{title}</button>)}
        {shown && <button type="button" className="pce-dock-loose" aria-label={`${words.loose} ${shown.title}`} title={words.loose} onClick={() => store.set({ loose: [...layout.loose, shown.id], tabs: { ...layout.tabs, [spot]: here.find(({ id }) => id !== shown.id)?.id } })}>⧉</button>}
      </header>
      {shown && <div key={shown.id} role="tabpanel" id={`pce-panel-${shown.id}`} aria-labelledby={`pce-tab-${shown.id}`} data-studio-panel={shown.id} style={text === 1 ? undefined : { zoom: text }}>{shown.render()}</div>}
    </section>;
  };
  const column = (side: Side) => {
    if (!sides[side]) return null; const both = ([0, 1] as const).every((n) => panels.some((panel) => panel.spot === `${side}/${n}` && !layout.loose.includes(panel.id))) && layout.tabs[`${side}/0`] !== null && layout.tabs[`${side}/1`] !== null, split = layout.split[side];
    return <aside key={side} className="pce-dock" onPointerOver={(e) => tellWhole(e.nativeEvent)} data-side={side} style={{ top, [side]: 0, width: sides[side] } as CSSProperties}>
      {/* One that is alone takes the whole side: less than 1 would leave the rest empty. */}
      {half(`${side}/0`, both ? String(split) : "1")}
      {both && <div className="pce-dock-split" role="separator" aria-orientation="horizontal" aria-label={`${words.size ?? ""} ${side}`} aria-valuenow={Math.round(split * 100)} title={words.size} tabIndex={0} onDoubleClick={() => share(side, 0.5)} onKeyDown={(e) => { const by = e.key === "ArrowUp" ? -0.04 : e.key === "ArrowDown" ? 0.04 : 0; if (!by) return; e.preventDefault(); e.stopPropagation(); share(side, split + by); }} onPointerDown={(e) => { const box = e.currentTarget.parentElement!.getBoundingClientRect(); drag(e, (_, dy) => share(side, split + dy / box.height)); }} />}
      {half(`${side}/1`, both ? String(1 - split) : "1")}
      <div className="pce-dock-edge" role="separator" aria-orientation="vertical" aria-label={`${words.size ?? ""} ${side}`} aria-valuenow={sides[side]} title={words.size} tabIndex={0} onDoubleClick={() => widen(side, START.width[side])} onKeyDown={(e) => { const by = e.key === "ArrowLeft" ? -20 : e.key === "ArrowRight" ? 20 : 0; if (!by) return; e.preventDefault(); e.stopPropagation(); widen(side, sides[side] + (side === "left" ? by : -by)); }} onPointerDown={(e) => { const from = sides[side]; drag(e, (dx) => widen(side, from + (side === "left" ? dx : -dx))); }} />
    </aside>;
  };
  return <>
    {column("left")}{column("right")}
    {panels.filter(({ id }) => layout.loose.includes(id)).map(({ id, title, render, at }, i) => <Window key={id} text={text} words={words} id={`loose-${id}`} panel={id} title={title} at={at ?? [sides.left + 24 + i * 28, top + 24 + i * 28]} onDock={() => { const { spot } = panels.find((one) => one.id === id)!; store.set({ loose: layout.loose.filter((one) => one !== id), tabs: { ...layout.tabs, [spot]: id }, away: layout.away.filter((one) => one !== spot.split("/")[0]) }); }} dockLabel={words.dock} onClose={() => { const { spot } = panels.find((one) => one.id === id)!; store.set({ loose: layout.loose.filter((one) => one !== id), tabs: { ...layout.tabs, [spot]: layout.tabs[spot] !== undefined ? layout.tabs[spot] : panels.find((one) => one.spot === spot && one.id !== id && !layout.loose.includes(one.id))?.id ?? null } }); }}>{render()}</Window>)}
  </>;
}

/** Tells the page how much room is left for what is worked on: `--pce-editor-bar`, `--pce-editor-left` and `--pce-editor-right`. */
export function useRoom(top: number, { left, right }: Record<Side, number>, on: boolean): void {
  useEffect(() => {
    if (!on) return; const { style } = document.documentElement, all = { bar: top, left, right }; for (const [name, size] of Object.entries(all)) style.setProperty(`--pce-editor-${name}`, `${size}px`);
    return () => { for (const name of Object.keys(all)) style.removeProperty(`--pce-editor-${name}`); };
  }, [top, left, right, on]);
}
