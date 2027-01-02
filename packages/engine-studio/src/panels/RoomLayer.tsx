"use client";
// Over the room while it is being edited: what can be touched, who is in it, its exits, its floor and its lights, to be dragged, made bigger and given another shape.
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { kitOf, nameOf, THING_NAMES } from "../editor/adventureCommands";
import { readAt, type ContentTree } from "../editor/content";
import { approachedAt, movedBy, outlined, PICTURED, SINGLE, sizedTo, thingsOf, under, type Box, type Change, type Spot, type Thing, type ThingKind } from "../editor/room";
import { setWorkView, type WorkView } from "../editor/view";
import type { Result } from "../result";
import type { Stage } from "../stage/stage";
import type { Entry, OpenMenu } from "./ContextMenu";
import { MAKEABLE } from "../editor/making";
import { bodiesOf, grown, rotated, tallAt } from "../editor/space";
import { ownOf, withTouches } from "../editor/touches";
import { calm, spun } from "../stage/turning";
import { bringInSight, lookAtPixel, lookingAt, moveZoom, roomPoint } from "./eye";
import { useLocale, useWords } from "./words";

/** One colour for each kind, as in its list. */
export const COLOURS: Record<ThingKind, string> = { hotspots: "#6ea8ff", npcs: "#b58cff", transitions: "#4fe0ff", initialItems: "#ffb36b", spawn: "#7fd88f", floor: "#7fd88f", holes: "#ff7a8a", areas: "#e8d36b", walls: "#ff7a8a", lights: "#ffc857", particles: "#d9c7ff", overlays: "#c9ced8", planes: "#c9ced8", models: "#ff9f5a", camera: "#f4f6fb" };
/** What is dragged of it. */
type Part = { what: "all" } | { what: "corner"; x: 0 | 1; y: 0 | 1 } | { what: "point"; index: number; /** It was not there: it is between two that are. */ fresh?: true } | { what: "approach" } | { what: "turn"; /** From its handle, that only notices what is meant. */ calm?: true } | { what: "grow" } | { what: "view" };
interface Held { part: Part; thing: Thing | null; tree: ContentTree; from: Spot; client: [number, number]; name: string; moved: boolean; pointer: number; /** Where the camera was. */ eye: Spot | null }
/** Those that have a picture of their own. */
const PICTURES: readonly ThingKind[] = ["planes", "overlays"];
let drags = 0;
/** What can be done with something of the room, for the right button. `below`: what else there is there. */
export function thingEntries(now: ContentTree, thing: Thing, below: readonly Thing[], locale: string, t: (word: string) => string, /** Where it was pressed. */ at?: Spot): Entry[] {
  const { kind, path: id } = thing, to = kind === "transitions" ? String((readAt(now, id) as { targetSceneId?: string } | undefined)?.targetSceneId) : null, only = SINGLE.includes(kind), called = (one: Thing) => (SINGLE.includes(one.kind) ? t(THING_NAMES[one.kind]) : nameOf(now, one, locale));
  return [
    ...(["hotspots", "npcs", "areas"].includes(kind) ? [["things.story", { id }] as const] : []), ...(PICTURES.includes(kind) && (readAt(now, id) as { image?: string } | undefined)?.image ? [["draw.open", { path: id }, t("Retocar su dibujo")] as const] : []), ...(to ? [[`game.room.${to}`, {}, t("Ir a esa sala")] as const] : []), ...(kind === "floor" ? [["things.add.holes", at ? { at: [Math.round(at[0]), Math.round(at[1])] } : {}, `${t("Añadir")}: ${t(THING_NAMES.holes)}`] as const] : []), ...(kind === "hotspots" || kind === "npcs" ? [["things.approach", { id, at: thing.approach ? null : [Math.round(thing.spot[0]), Math.round(thing.box.y + thing.box.height + 4)] }, t(thing.approach ? "Usarlo desde donde se esté" : "Acercarse antes de usarlo")] as const] : []), null,
    ...(kind === "models" ? [["edit.turn.left", { id }], ["edit.turn.right", { id }]] as const : []), ...(only ? [] : [["things.duplicate", { id }], ["things.remove", { id }]] as const), ["content.open", { path: id }, t("Verlo todo")], null, ...below.slice(0, 6).map((one) => ["things.select", { id: one.path }, `${t("Elegir")}: ${called(one)}`] as const),
  ];
}

export function RoomLayer({ only, stage, now, sceneId, view, zooms, onMenu, onStory, onDraw, tell }: { /** The kinds of things that are seen; without it, all of them. */ only?: readonly ThingKind[]; onMenu: OpenMenu; /** What happens with something: it is shown. */ onStory: (path: string) => void; /** A picture is going to be touched up. */ onDraw: (path: string) => void; stage: Stage; now: ContentTree; sceneId: string; view: WorkView; /** Those that make sense in this window. */ zooms: () => readonly number[]; tell: (answer: Result<unknown>) => void }) {
  const t = useWords(), locale = useLocale(), scene = now.scenes[sceneId], kit = useMemo(() => (scene ? kitOf(now, sceneId) : null), [now, scene, sceneId]), things = useMemo(() => (kit ? thingsOf(now, sceneId, kit).filter(({ kind }) => !only || only.includes(kind)) : []), [now, sceneId, kit, only]), chosen = things.find(({ path }) => path === view.thing);
  const paper = useRef<SVGGElement>(null), layer = useRef<SVGSVGElement>(null), held = useRef<Held | null>(null), waiting = useRef<Spot | null>(null), /** The right button has just said that no place is wanted. */ refused = useRef(false), [pixel, setPixel] = useState(4), [over, setOver] = useState<string | null>(null), px = 1 / pixel;
  // It goes with the camera of the game, that moves by itself.
  useEffect(() => { let request = 0; const follow = () => { request = requestAnimationFrame(follow); const at = roomPoint(0, 0); if (!at || !paper.current) return; paper.current.setAttribute("transform", `translate(${-at.x * at.pixel} ${-at.y * at.pixel}) scale(${at.pixel})`); setPixel((had) => (Math.abs(had - at.pixel) < 0.01 ? had : at.pixel)); }; follow(); return () => cancelAnimationFrame(request); }, []);
  // What is chosen in its list may be out of the picture; and once it is over, the camera goes back to whom it follows.
  const spot = useRef<Spot | null>(null); useEffect(() => { spot.current = chosen?.spot ?? null; }); useEffect(() => { if (view.thing && spot.current && !held.current) bringInSight(spot.current); }, [view.thing]);
  useEffect(() => () => lookAtPixel(null), [sceneId]);
  if (!kit) return null;
  const frame = kit.projection.camera.frame as Spot, editing = view.room;

  const write = (changes: Change[], stroke = "") => { if (changes.length) tell(stage.editAll(changes, stroke)); };
  const place = (e: { clientX: number; clientY: number }): Spot | null => { const at = roomPoint(e.clientX, e.clientY); return at ? [at.x, at.y] : null; };
  const grab = (e: ReactPointerEvent, part: Part, thing: Thing | null) => { const from = place(e); if (!from) return; e.preventDefault(); e.stopPropagation(); layer.current?.focus({ preventScroll: true }); layer.current?.setPointerCapture(e.pointerId); held.current = { part, thing, tree: now, from, client: [e.clientX, e.clientY], name: `drag ${++drags}`, moved: false, pointer: e.pointerId, eye: lookingAt() }; };
  const down = (e: ReactPointerEvent) => {
    const at = place(e); refused.current = false; if (!at) return; if (view.aim) { e.preventDefault(); refused.current = e.button === 2; if (e.button === 0) tell(stage.edit(view.aim, kit.standAt(Math.round(at[0]), Math.round(at[1])))); setWorkView({ aim: null }); return; }
    if (e.button > 1) return; if (e.button === 1) { const all = under(things, at, frame), one = all.find(({ path }) => path === view.thing) ?? all.find(({ kind }) => kind === "models"), turns = one && bodyOf(now, one)?.turns[1]; if (one && turns) setWorkView({ thing: one.path }); grab(e, { what: one && turns ? "turn" : "view" }, one && turns ? one : null); return; }
    // The one that is selected keeps being it, though something smaller is over it: Alt, the next one under the mouse.
    const all = under(things, at, frame), own = all.findIndex(({ path }) => path === view.thing), found = e.altKey ? all[(own + 1) % all.length] : own >= 0 ? all[own] : all[0]; setWorkView({ thing: found?.path ?? null }); grab(e, { what: found ? "all" : "view" }, found ?? null);
  };
  const bodyOf = (tree: ContentTree, { path }: Thing) => bodiesOf(tree, sceneId, kit).find((one) => one.path === path), /** With Shift, it goes round like a wheel. */ rolled = useRef(false);
  /** As much smaller as somebody would be seen there. */
  const further = (tree: ContentTree, thing: Thing, moved: Change[]): Change[] => { const body = bodyOf(tree, thing), own = ownOf(thing.path, moved), to = own.find(([path]) => path.endsWith("/position"))?.[1] as readonly number[] | undefined, by = body && to ? tallAt(scene as never, to[2]!, to[0]) / tallAt(scene as never, body.at[2], body.at[0]) : 1; return body && Math.abs(by - 1) > 0.005 ? withTouches(tree, thing.path, [...own, ...ownOf(thing.path, grown(tree, body, [by, by, by]))]) : moved; };
  /** What is asked for while something is dragged, worked out from how it was when it was taken. */
  const changesOf = ({ part, thing, tree, from }: Held, to: Spot): Change[] => {
    if (!thing) return []; const dx = Math.round(to[0] - from[0]), dy = Math.round(to[1] - from[1]);
    if (part.what === "all") { const moved = movedBy(tree, sceneId, thing, dx, dy, kit); return view.shrink && thing.kind === "models" ? further(tree, thing, moved) : moved; }
    if (part.what === "grow") { const body = bodyOf(tree, thing), high = Math.max(4, thing.box.height), by = Math.max(0.05, (high - (to[1] - from[1])) / high); return body ? grown(tree, body, [by, by, by]) : []; } if (part.what === "approach") return approachedAt(thing, [Math.round(to[0]), Math.round(to[1])], kit);
    if (part.what === "turn") { const body = bodyOf(tree, thing), [mx, my] = [(to[0] - from[0]) * pixel, (to[1] - from[1]) * pixel].map((n) => (part.calm ? calm(n) : n)) as [number, number]; return body ? rotated(tree, body, spun(body.turn, mx, my, { roll: rolled.current, upright: !body.turns[0] })) : []; }
    if (part.what === "point") { const points = [...thing.outline!], next: Spot = [Math.round(to[0]), Math.round(to[1])]; points.splice(part.index, part.fresh ? 0 : 1, next); return outlined(tree, sceneId, thing, points, kit); }
    if (part.what !== "corner") return []; const { box } = thing, x0 = part.x ? box.x : Math.round(to[0]), x1 = part.x ? Math.round(to[0]) : box.x + box.width, y0 = part.y ? box.y : Math.round(to[1]), y1 = part.y ? Math.round(to[1]) : box.y + box.height;
    // A light grows the same to all its sides.
    const bigger: Box = thing.kind === "lights" ? (([cx, cy]) => { const reach = Math.max(2, Math.hypot(to[0] - cx, to[1] - cy)); return { x: cx - reach, y: cy - reach, width: reach * 2, height: reach * 2 }; })(thing.spot) : { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) }; return sizedTo(tree, thing, bigger, kit);
  };
  const move = (e: ReactPointerEvent) => {
    const now = held.current, at = place(e); rolled.current = e.shiftKey; if (!at) return; if (!now) { if (editing && !view.aim) setOver(under(things, at, frame)[0]?.path ?? null); return; } if (now.pointer !== e.pointerId) return;
    if (now.part.what === "view") { if (view.zoom) { moveZoom(e.clientX - now.client[0], e.clientY - now.client[1]); now.client = [e.clientX, e.clientY]; } else if (now.eye) lookAtPixel([now.eye[0] - (e.clientX - now.client[0]) / pixel, now.eye[1] - (e.clientY - now.client[1]) / pixel]); return; }
    if (!now.moved && Math.hypot(e.clientX - now.client[0], e.clientY - now.client[1]) < 3) return; now.moved = true;
    // Once for each frame of the screen: the whole game is looked at each time.
    const first = waiting.current === null; waiting.current = at; if (first) requestAnimationFrame(() => { const to = waiting.current; waiting.current = null; if (to) write(changesOf(now, to), now.name); });
  };
  const drop = () => { const now = held.current, to = waiting.current; held.current = null; if (now?.moved && to) { waiting.current = null; write(changesOf(now, to), now.name); } };
  const menu = (e: React.MouseEvent) => {
    e.preventDefault(); if (refused.current || held.current) { refused.current = false; return; } const at = place(e); if (!at) return; const all = under(things, at, frame), found = all.find(({ path }) => path === view.thing) ?? all[0];
    if (found) { setWorkView({ thing: found.path }); onMenu(e, SINGLE.includes(found.kind) ? t(THING_NAMES[found.kind]) : nameOf(now, found, locale), [...thingEntries(now, found, all.filter((one) => one !== found), locale, t, at), ...(found.kind === "floor" ? [null, ...adding(at)] : [])]); }
    else { setWorkView({ thing: null }); onMenu(e, t("La sala"), [...adding(at), null, ["space.open"], ["room.background"], ["room.new"], ["story.open", { path: `scenes/${sceneId}` }, t("Qué pasa con ello")]]); }
  };
  /** Something new, right there. */
  const adding = ([x, y]: Spot): Entry[] => MAKEABLE.filter((kind) => (kind !== "initialItems" || Object.keys(now.items).length > 0) && (kind !== "transitions" || Object.keys(now.scenes).length > 1) && kind !== "holes" && kind !== "models").map((kind) => [`things.add.${kind}`, { at: [Math.round(x), Math.round(y)] }, `${t("Añadir")}: ${t(THING_NAMES[kind])}`]);
  const cut = (thing: Thing, index: number) => { if (thing.outline!.length > 3) write(outlined(now, sceneId, thing, thing.outline!.filter((_, i) => i !== index), kit)); };
  const wheel = (e: React.WheelEvent) => { const all = [0, ...zooms()], next = all[Math.max(0, all.indexOf(view.zoom)) + (e.deltaY < 0 ? 1 : -1)]; if (e.deltaY && next !== undefined) setWorkView({ zoom: next }); };
  const keys = (e: React.KeyboardEvent) => { const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key]; if (!step || !chosen || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); const far = e.shiftKey ? 8 : 1; write(movedBy(now, sceneId, chosen, step[0] * far, step[1] * far, kit), `nudge ${chosen.path}`); };

  const shape = (thing: Thing) => {
    const { kind, box, outline, path, spot, approach } = thing, on = thing === chosen, name = nameOf(now, thing, locale), full = box.width >= frame[0] * 0.98 && box.height >= frame[1] * 0.98; if (!on && (full || (PICTURED.includes(kind) && path !== over))) return null;
    const line = { fill: COLOURS[kind], fillOpacity: on ? 0.16 : path === over ? 0.12 : 0.04, stroke: COLOURS[kind], strokeWidth: on ? 2 : 1, strokeOpacity: on ? 1 : 0.7, vectorEffect: "non-scaling-stroke", strokeDasharray: thing.conditional ? "4 3" : undefined } as const;
    return <g key={path} data-thing={path} data-on={on || undefined}>
      {kind === "lights" ? <>{on && <circle cx={spot[0]} cy={spot[1]} r={box.width / 2} {...line} fillOpacity={0.05} />}<circle cx={spot[0]} cy={spot[1]} r={6 * px} {...line} fillOpacity={0.5} /></> : outline ? <polygon points={outline.map((p) => p.join()).join(" ")} {...line} /> : <rect x={box.x} y={box.y} width={box.width} height={box.height} {...line} />}
      {approach && on && <line x1={spot[0]} y1={spot[1]} x2={approach[0]} y2={approach[1]} stroke={COLOURS[kind]} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
      {(on || path === over || ["hotspots", "npcs", "transitions"].includes(kind)) && <text x={kind === "lights" ? spot[0] + 9 * px : Math.max(box.x, 0) + 3 * px} y={kind === "lights" ? spot[1] + 4 * px : Math.max(box.y, 0) + 13 * px} fontSize={12 * px} fill={COLOURS[kind]} stroke="#0a1220" strokeWidth={3 * px} paintOrder="stroke">{kind === "spawn" || kind === "floor" ? t(kind === "spawn" ? "Donde se empieza" : "Suelo") : name}</text>}
    </g>;
  };
  const knob = (key: string, [x, y]: Spot, part: Part, more: { soft?: boolean; round?: boolean; title: string; cut?: () => void }) => <rect key={key} data-knob={key} x={x - 5 * px} y={y - 5 * px} width={10 * px} height={10 * px} rx={more.round ? 5 * px : 0} fill={more.soft ? "#0a1220" : "#ffc857"} fillOpacity={more.soft ? 0.7 : 1} stroke={more.soft ? "#ffc857" : "#0a1220"} strokeWidth={1.5} vectorEffect="non-scaling-stroke" style={{ cursor: "grab" }} onPointerDown={(e) => { if (e.button === 0 && e.altKey && more.cut) { e.stopPropagation(); more.cut(); } else if (e.button === 0) grab(e, part, chosen!); }} onContextMenu={(e) => { if (more.cut) { e.preventDefault(); e.stopPropagation(); more.cut(); } }}><title>{more.title}</title></rect>;

  return <svg ref={layer} className="pce-studio-room" data-room-things data-aim={view.aim ? "" : undefined} tabIndex={0} role="application" aria-label={t("La sala, para editarla")} onPointerDown={down} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onPointerLeave={() => setOver(null)} onWheel={wheel} onKeyDown={keys} onDoubleClick={() => { if (chosen && ["hotspots", "npcs", "areas"].includes(chosen.kind)) onStory(chosen.path); else if (chosen && PICTURES.includes(chosen.kind)) onDraw(chosen.path); }} onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }} onContextMenu={menu}>
    <g ref={paper}>{editing && <>
      {[...things].sort((a, b) => Number(a === chosen) - Number(b === chosen) || b.box.width * b.box.height - a.box.width * a.box.height).map(shape)}
      {chosen?.sized && (chosen.kind === "lights" ? knob("size", [chosen.box.x + chosen.box.width, chosen.spot[1]], { what: "corner", x: 1, y: 1 }, { title: t("Alcance") }) : ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).map(([x, y]) => knob(`corner-${x}${y}`, [chosen.box.x + x * chosen.box.width, chosen.box.y + y * chosen.box.height], { what: "corner", x, y }, { title: t("Arrastra para cambiar su tamaño") })))}
      {chosen?.outline?.map((point, i, all) => { const [nx, ny] = all[(i + 1) % all.length]!; return knob(`between-${i}`, [(point[0] + nx) / 2, (point[1] + ny) / 2], { what: "point", index: i + 1, fresh: true }, { soft: true, round: true, title: t("Arrastra para añadir una esquina") }); })}
      {chosen?.outline?.map((point, i) => knob(`point-${i}`, point, { what: "point", index: i }, { title: t("Arrastra la esquina; con el botón derecho, se quita"), cut: () => cut(chosen, i) }))}
      {chosen?.kind === "models" && <g data-knob="turn" transform={`translate(${chosen.box.x + chosen.box.width / 2} ${Math.max(chosen.box.y - 24 * px, 20 * px)}) scale(${px})`} style={{ cursor: "ew-resize" }} onPointerDown={(e) => { if (e.button === 0) grab(e, { what: "turn", calm: true }, chosen); }}><circle r={14} fill="#111a2a" stroke="#ffc857" strokeWidth={1.5} /><text textAnchor="middle" dominantBaseline="central" fontSize={17} fill="#ffc857">↻</text><title>{t("Arrastra para girarlo; con Mayús, como una rueda")}</title></g>}
      {chosen?.kind === "models" && <g data-knob="grow" transform={`translate(${chosen.box.x + chosen.box.width} ${Math.max(chosen.box.y, 8 * px)}) scale(${px})`} style={{ cursor: "ns-resize" }} onPointerDown={(e) => { if (e.button === 0) grab(e, { what: "grow" }, chosen); }}><rect x={-7} y={-7} width={14} height={14} fill="#ffc857" stroke="#0a1220" strokeWidth={1.5} /><title>{t("Arrastra arriba o abajo para cambiar su tamaño")}</title></g>}
      {chosen?.approach && knob("approach", chosen.approach, { what: "approach" }, { round: true, title: t("Adónde se va antes de usarlo") })}
    </>}</g>
  </svg>;
}
