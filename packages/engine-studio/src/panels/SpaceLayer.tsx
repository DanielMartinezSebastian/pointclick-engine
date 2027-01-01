"use client";
// The view in three dimensions, over the game: its canvas, its buttons, the names of things and, in a corner, what whoever plays will see.
import { useEffect, useMemo, useRef, useState } from "react";
import type { GameScene, GameVec2, GameVec3 } from "@pointclick-engine/engine-core";
import { getSceneAnimationState } from "@pointclick-engine/engine-core/advanced";
import { kitOf, nameOf, SHAPES, THING_NAMES } from "../editor/adventureCommands";
import type { ContentTree } from "../editor/content";
import { MAKEABLE } from "../editor/making";
import { SINGLE, thingsOf, type Change } from "../editor/room";
import { approachedFrom, backdropOf, bodiesOf, bodyOfPiece, carried, feetOf, grown, hasVolume, pieceAt, reshaped, rotated, type Body } from "../editor/space";
import { GRIPS, SPACE_LAYERS, SPACE_VIEWS, type SpaceHands } from "../editor/spaceCommands";
import { setWorkView, type WorkView } from "../editor/view";
import type { Result } from "../result";
import type { PieceChange, Stage, StageState } from "../stage/stage";
import { createSpinner } from "../stage/spinner";
import { pieceSpun } from "../stage/turning";
import type { Entry, OpenMenu } from "./ContextMenu";
import { sceneSeen } from "./eye";
import { COLOURS, thingEntries } from "./RoomLayer";
import { createSpaceViewer, type Dragged, type SpaceHost, type SpaceViewer } from "./spaceViewer";
import { useLocale, useWords, type Word } from "./words";

let viewer: SpaceViewer | null = null;
/** For the orders. */
export const spaceHands: SpaceHands = { eye: () => viewer?.eye() ?? null, fit: (path) => viewer?.fit(path) };

const KINDS = { ...COLOURS, target: "#f4f6fb", piece: "#ffc857" }, NAMED: readonly string[] = ["hotspots", "npcs", "transitions", "lights", "models", "camera", "target"];
let drags = 0;

export function SpaceLayer({ stage, state, now, sceneId, view, run, onMenu, tell }: { stage: Stage; state: StageState; now: ContentTree; sceneId: string; view: WorkView; run: (id: string, args?: Record<string, unknown>) => void; onMenu: OpenMenu; tell: (answer: Result<unknown> | Promise<Result<unknown>>) => void }) {
  const t = useWords(), locale = useLocale(), scene = now.scenes[sceneId] as unknown as GameScene, kit = useMemo(() => kitOf(now, sceneId), [now, sceneId]), names = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), spinner = useMemo(() => createSpinner(stage), [stage]), [lost, setLost] = useState(false);
  const { pieces, selected } = state, bodies = useMemo((): Body[] => {
    const { poses } = getSceneAnimationState(); return [...bodiesOf(now, sceneId, kit), ...pieces.filter((piece) => piece.scene === sceneId && !piece.hidden).flatMap((piece) => { const pose = poses[`studio:${piece.id}`]; return pose ? [bodyOfPiece(piece, pose, kit)] : []; })];
  }, [now, sceneId, kit, pieces]), chosen = view.thing ?? (selected ? `piece:${selected}` : null);
  const title = (body: Body) => (body.kind === "piece" ? pieces.find(({ id }) => id === body.id)?.name ?? body.id : body.kind === "target" ? t("Adonde mira la cámara") : SINGLE.includes(body.kind) ? t(THING_NAMES[body.kind]) : nameOf(now, { kind: body.kind, id: body.id, path: body.path }, locale));

  /** What is being dragged, as it was when it was taken. */
  const held = useRef<{ tree: ContentTree; body: Body; name: string } | null>(null);
  const changesOf = ({ tree, body }: { tree: ContentTree; body: Body }, dragged: Dragged): Change[] => {
    switch (dragged.what) {
      case "move": return carried(tree, sceneId, body, dragged.to, kit); case "turn": return rotated(tree, body, dragged.to); case "size": return grown(tree, body, dragged.by); case "approach": return approachedFrom(body, dragged.to);
      case "point": { const all = [...outlineOf(body)]; all.splice(dragged.index, dragged.fresh ? 0 : 1, dragged.to); return reshaped(tree, sceneId, body, all, kit); }
      default: return [];
    }
  };
  const choose = (path: string | null) => { const piece = path?.startsWith("piece:") ? path.slice(6) : null; stage.select(piece); setWorkView({ thing: piece ? null : path, room: true }); };
  const write = (changes: Change[], name = "") => { if (changes.length) tell(stage.editAll(changes, name)); };
  const adding = (place: GameVec3): Entry[] => [["things.add.models", { place }, t("Traer un modelo 3D")], ...SHAPES.map(([shape, label]) => [`things.shape.${shape}`, { place }, `${t("Añadir")}: ${t(label)}`] as const), null, ...MAKEABLE.filter((kind) => !["models", "overlays", "planes"].includes(kind) && (kind !== "initialItems" || Object.keys(now.items).length > 0) && (kind !== "transitions" || Object.keys(now.scenes).length > 1) && (kind !== "holes" || scene.ground.walkable)).map((kind) => [`things.add.${kind}`, { place }, `${t("Añadir")}: ${t(THING_NAMES[kind])}`] as const)];
  const host: SpaceHost = {
    game: sceneSeen, choose, aimed: (place) => { if (!view.aim) return false; if (place) tell(stage.edit(view.aim, [place[0], Math.round((place[1] + 0.95) * 100) / 100, place[2]])); setWorkView({ aim: null }); return true; },
    drag: (path, dragged, when) => {
      if (when === "first" || !held.current) { const body = bodies.find((one) => one.path === path); if (!body) return; held.current = { tree: now, body, name: `space ${++drags}` }; } const from = held.current!;
      if (from.body.kind === "piece") { const piece = stage.getState().pieces.find(({ id }) => id === from.body.id), was = state.pieces.find(({ id }) => id === from.body.id); if (when === "first") first.current = was ?? null; const had = first.current; if (piece && had && dragged.what === "move") tell(stage.change(piece.id, pieceAt(had, from.body, dragged.to, kit), when !== "last")); else if (piece && had) { const next = pieceTurned(had, dragged); if (next) spinner.turn(piece.id, next); if (when === "last") spinner.end(piece.id); } }
      else write(changesOf(from, dragged), from.name);
      if (when === "last") held.current = null;
    },
    freed: () => setWorkView({ space: "free" }),
    cut: (path, index) => { const body = bodies.find((one) => one.path === path), all = body && outlineOf(body); if (body && all && all.length > 3) write(reshaped(now, sceneId, body, all.filter((_, i) => i !== index), kit)); },
    menu: (at, path, place, below) => {
      const body = bodies.find((one) => one.path === path), e = { clientX: at.clientX, clientY: at.clientY, preventDefault: () => undefined } as unknown as Parameters<OpenMenu>[0]; if (body && body.kind !== "piece") choose(body.path);
      const others = below.slice(0, 6).flatMap((other) => { const one = bodies.find((each) => each.path === other); return one && one.kind !== "piece" && one.kind !== "target" ? [["things.select", { id: one.path }, `${t("Elegir")}: ${title(one)}`] as const] : []; });
      const thing = body && thingsOf(now, sceneId, kit).find((one) => one.path === body.path), own: Entry[] = !body ? [] : body.kind === "piece" ? [["windows.asset", { on: true }, t("Editar su dibujo")], ["edit.remove", { ids: [body.id] }]] : body.kind === "target" ? [] : thing ? [["space.fit", { id: body.path }], ...(body.kind === "models" ? ([["models.touch", { id: body.path }], ["models.person", { id: body.path }]] as const) : []), ...thingEntries(now, thing, [], locale, t).filter((entry) => !entry || entry[0] !== "things.approach")] : [];
      if (body?.kind === "piece") stage.select(body.id); const onFloor = !body || body.kind === "floor" || body.kind === "areas" || body.form.what === "card";
      onMenu(e, body ? title(body) : t("La sala en 3D"), [...own, ...(others.length ? [null, ...others] : []), ...(place && (onFloor || body?.kind === "models") ? [null, ...adding(place)] : []), null, ["room.camera.here"], ["room.background"]]);
    },
    story: (path) => { if (/\/(hotspots|npcs|areas)\//.test(path)) run("things.story", { id: path }); },
    drawn: (project, over) => {
      const node = names.current; if (!node) return; for (const one of node.children as unknown as HTMLElement[]) { const body = known.current.get(one.dataset.path!); if (!body) continue; const top = body.form.what === "person" ? body.form.height : body.form.what === "box" ? body.form.half[1] : body.form.what === "model" ? Math.max(...body.form.corners.map(([, y]) => y)) - body.at[1] : 0.2, { x, y, seen } = project([body.at[0], body.at[1] + top, body.at[2]]), shown = seen && (one.dataset.on !== undefined || one.dataset.always !== undefined || body.path === over); one.hidden = !shown; if (shown) one.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -110%)`; }
    },
  };
  const hosts = useRef(host), known = useRef(new Map<string, Body>()), first = useRef<(typeof pieces)[number] | null>(null); useEffect(() => { hosts.current = host; known.current = new Map(bodies.map((body) => [body.path, body])); });

  useEffect(() => {
    const box = frame.current!, canvas = document.createElement("canvas"); canvas.tabIndex = 0; canvas.dataset.testid = "space-canvas"; box.prepend(canvas); let made: SpaceViewer;
    const last = <K extends keyof SpaceHost>(key: K) => ((...args: never[]) => (hosts.current[key] as (...all: never[]) => unknown)(...args)) as SpaceHost[K];
    try { made = viewer = createSpaceViewer(canvas, { game: last("game"), choose: last("choose"), aimed: last("aimed"), drag: last("drag"), cut: last("cut"), freed: last("freed"), menu: last("menu"), story: last("story"), drawn: last("drawn") }); } catch { canvas.remove(); setLost(true); return; }
    // For a test: where a place of the world is in the page.
    Object.assign(canvas, { where: made.where }); const fit = () => made.resize(box.clientWidth, box.clientHeight), watch = new ResizeObserver(fit); watch.observe(box); fit(); return () => { watch.disconnect(); made.dispose(); canvas.remove(); if (viewer === made) viewer = null; };
  }, []);
  const backdrop = useMemo(() => backdropOf(scene, kit), [scene, kit]);
  useEffect(() => {
    const { ground } = scene; /* Whoever looks through the camera does not see it. */ const shown = view.space === "game" ? bodies.filter(({ kind }) => kind !== "camera" && kind !== "target") : bodies; viewer?.show({ room: sceneId, bodies: shown, backdrop, background: seeIn(state, scene.background), pixelated: Boolean(scene.pixelArt), ground: { x: [ground.minX, ground.maxX], z: hasVolume(scene) ? [ground.minZ, ground.maxZ] : [ground.minZ, kit.projection.floorZ(kit.projection.camera.frame[1], kit.FEET_Y)], feet: feetOf(scene) }, chosen, grip: view.grip, snap: view.snap, unseen: view.unseen, colours: KINDS, volume: hasVolume(scene) }, view.space ?? "free");
  }, [bodies, backdrop, scene, kit, sceneId, chosen, state, view.grip, view.snap, view.unseen, view.space]);

  const step = (e: React.KeyboardEvent) => {
    const way = ({ ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: e.altKey ? [0, 1, 0] : [0, 0, -1], ArrowDown: e.altKey ? [0, -1, 0] : [0, 0, 1] } as Record<string, GameVec3>)[e.key], body = bodies.find(({ path }) => path === chosen); if (!way || !body || e.ctrlKey || e.metaKey || (e.target as Element).closest("button, summary")) return;
    e.preventDefault(); e.stopPropagation(); const far = e.shiftKey ? 1 : view.snap ? 0.25 : 0.05, to = body.at.map((n, i) => n + way[i]! * far) as GameVec3; if (body.kind === "piece") { const piece = pieces.find(({ id }) => id === body.id); if (piece) tell(stage.change(piece.id, pieceAt(piece, body, to, kit))); } else write(carried(now, sceneId, body, to, kit), `nudge ${body.path}`);
  };
  const button = (id: string, label: string, sign: string, on: boolean, key?: string) => <button key={id} type="button" title={key ? `${t(label)} (${key})` : t(label)} aria-label={t(label)} aria-pressed={on} onClick={() => run(id)}>{sign}</button>, held3 = bodies.find(({ path }) => path === chosen);
  return <div ref={frame} className="pce-studio-space" data-room-things data-space={view.space ?? undefined} role="application" aria-label={t("La sala en 3D")} onKeyDown={step}>
    {lost && <p role="alert">WebGL</p>}
    <div ref={names} className="pce-studio-space-names" aria-hidden>{bodies.filter((body) => NAMED.includes(body.kind) || body.path === chosen).map((body) => <span key={body.path} data-path={body.path} data-on={body.path === chosen || undefined} data-always={["hotspots", "npcs", "transitions"].includes(body.kind) && !view.unseen.includes("things") ? "" : undefined} style={{ color: body.path === chosen ? undefined : KINDS[body.kind] }} hidden>{title(body)}</span>)}</div>
    <div className="pce-studio-space-bar">
      <div role="group" aria-label={t("Vista 3D")}>{SPACE_VIEWS.map(([id, label, key]) => button(`space.view.${id}`, label, t(SHORT[id]), view.space === id, key))}</div>
      <div role="group" aria-label={t("Con las flechas")}>{GRIPS.map(([id, label, key]) => button(`space.grip.${id}`, label, { move: "✥", turn: "↻", size: "⤢" }[id], view.grip === id, key))}{button("space.snap", "De cuarto en cuarto y de 15 en 15 grados", t("Imán"), view.snap, "X")}{button("space.fit", "Encuadrar lo elegido", "⌖", false, "F")}</div>
      <details><summary>{t("Qué se ve")}</summary><div>{SPACE_LAYERS.map(([id, label]) => <label key={id} className="pce-studio-check"><input type="checkbox" checked={!view.unseen.includes(id)} onChange={(e) => run(`space.show.${id}`, { on: e.target.checked })} />{t(label)}</label>)}</div></details>
      <button type="button" title={`${t("Vista 3D de la sala")} (Shift+D)`} aria-label={t("Cerrar")} onClick={() => run("space.open", { on: false })}>×</button>
    </div>
    <p className="pce-studio-space-help">{held3 ? <b>{title(held3)} · {held3.at.map((n) => Math.round(n * 100) / 100).join(", ")} </b> : null}{t("Botón central: gira lo que hay debajo o, sobre el fondo, la escena. Con Mayús, inclina o desplaza. La rueda acerca.")}</p>
  </div>;
}
/** What a drawing becomes when it is turned or made bigger in the room. */
function pieceTurned(piece: StageState["pieces"][number], dragged: Dragged): PieceChange | null {
  if (dragged.what === "turn") return { angle: ((Math.round(-dragged.to[1]) % 360) + 360) % 360 }; if (dragged.what === "size") { const most = dragged.by.reduce((a, b) => (Math.abs(b - 1) > Math.abs(a - 1) ? b : a)); return { height: Math.max(4, Math.round(piece.height * Math.abs(most))) }; }
  return dragged.what === "spin" ? spunChange(piece, dragged.dx, dragged.dy, dragged.lean) : null;
}
/** With the mouse: round and from higher or, leaning, to its sides. */
export function spunChange({ angle, settings }: StageState["pieces"][number], dx: number, dy: number, lean: boolean): PieceChange { const { elevation, leanX, leanZ } = settings, next = pieceSpun({ angle, elevation, leanX, leanZ }, dx, dy, lean); return "leanX" in next ? { settings: next } : "elevation" in next ? { angle: next.angle, settings: { elevation: next.elevation } } : next; }
const SHORT: Readonly<Record<string, Word>> = { free: "Libre", top: "Planta", front: "Frente", side: "Lado", game: "Juego" };
const outlineOf = ({ form }: Body): readonly GameVec2[] => (form.what === "outline" ? form.points : form.what === "model" ? form.outline ?? [] : []);
/** What is at an address of the studio, for the page. */
const seeIn = (state: StageState, url: string) => (url.startsWith("studio:file/") ? state.files[url.slice(12)] ?? "" : url);
