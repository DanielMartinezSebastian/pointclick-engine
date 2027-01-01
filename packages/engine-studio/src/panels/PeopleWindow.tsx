"use client";
// Who has volume in the game: what they look like, which movement is for what, and whether they are played or are in a room.
import { useEffect, useState } from "react";
import { usePartyStore, type GameCharacter } from "@pointclick-engine/engine-core";
import { loadSceneModel } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { castOf, usesOf, type Clip } from "../editor/cast";
import { pathOf } from "../editor/content";
import { ClipViewer } from "./ClipViewer";
import { Check, Pick, Range } from "./controls";
import type { MakingDesk } from "./StoryWindow";
import { useWords, type Word } from "./words";

const MOMENTS: readonly (readonly ["idle" | "walk" | "talk", Word])[] = [["idle", "Quieto"], ["walk", "Al andar"], ["talk", "Al hablar"]];

/** The movements that a file brings; `null`, it is still being opened. */
function useClips(url: string): readonly Clip[] | null {
  const [known, setKnown] = useState<{ url: string; clips: readonly Clip[] } | null>(null);
  useEffect(() => { let gone = false; const tell = (clips: readonly Clip[]) => { if (!gone) setKnown({ url, clips }); }; if (url) loadSceneModel(url).then((model) => tell(model.clips.map(({ name, duration }) => ({ name, seconds: Math.max(0.05, Math.round(duration * 100) / 100) }))), () => tell([])); return () => { gone = true; }; }, [url]);
  return known?.url === url ? known.clips : null;
}

export function PeoplePanel({ desk, id: asked, onId }: { desk: MakingDesk; id: string | null; onId: (id: string) => void }) {
  const t = useWords(), { now, run } = desk, all = castOf(now), one = all.find(({ id }) => id === asked) ?? all[0];
  return <>
    <button type="button" className="pce-studio-main" onClick={() => run("characters.new")}>{t("Traer un personaje 3D")}</button>
    {!all.length && <p>{t("Un modelo con esqueleto: GLB, FBX… Si cada movimiento viene en su archivo, elígelos todos a la vez.")}</p>}
    {all.length > 0 && <ul className="pce-studio-things" aria-label={t("Personajes")}>{all.map(({ id, lead }) => <li key={id} data-selected={id === one?.id || undefined}><button type="button" aria-pressed={id === one?.id} onClick={() => onId(id)}><i aria-hidden style={{ background: lead ? "#ffc857" : "#b58cff" }} /><span>{id}</span><small>{lead ? t("Quien se maneja") : usesOf(now, id).length ? t("En una sala") : ""}</small></button></li>)}</ul>}
    {one && <Person key={one.id} desk={desk} one={one} />}
  </>;
}

function Person({ desk, one }: { desk: MakingDesk; one: GameCharacter }) {
  const t = useWords(), { now, run, write, see } = desk, { id } = one, url = see(one.src), clips = useClips(url), [shown, setShown] = useState<string | undefined>(), clip = shown ?? one.clips?.idle ?? one.clips?.walk ?? clips?.[0]?.name, party = usePartyStore((s) => s.active !== null), gestures = Object.entries(one.actions ?? {}), rooms = usesOf(now, id);
  const set = (key: string, value: unknown) => write([[pathOf("characters", id, key), value]]), look = (name: string | undefined) => setShown(name), options = (clips ?? []).map(({ name }) => ({ id: name, label: name.split("|").pop()! })), spare = (clips ?? []).filter(({ name }) => !gestures.some(([, gesture]) => gesture.clip === name));
  return <div className="pce-studio-inner" data-testid="person">
    <ClipViewer url={url} clip={clip} turn={one.turn ?? 0} label={t("Cómo se mueve")} />
    {clips === null ? <p>{t("Abriendo el modelo…")}</p> : !clips.length ? <p>{t("No trae movimientos.")}</p> : <>
      <Pick label={t("Ver")} value={clip ?? ""} options={options} onChange={look} />
      {MOMENTS.map(([moment, label]) => <Pick key={moment} label={t(label)} value={one.clips?.[moment] ?? ""} first="—" options={options} onChange={(name) => { run("characters.clip", { id, moment, clip: name || null }); look(name || undefined); }} />)}
    </>}
    <button type="button" onClick={() => run("characters.more", { id })}>{t("Añadir movimientos de otros archivos")}</button>
    <div className="pce-studio-two"><button type="button" title={t("Su cara ha de mirar hacia la flecha")} onClick={() => set("turn", ((one.turn ?? 0) + 90) % 360)}>{t("Girarlo 90°")}</button><button type="button" onClick={() => run("characters.place", { id })}>{t("Ponerlo en la sala")}</button></div>
    <Range label={t("Altura, comparado con los demás")} min={0.2} max={3} step={0.05} value={one.scale ?? 1} onChange={(n) => set("scale", n)} />
    {one.clips?.walk && <Range label={t("Paso: más, si los pies resbalan hacia delante")} min={0.1} max={4} step={0.05} value={one.pace ?? 1} onChange={(n) => set("pace", n)} />}
    {!party && <Check label={t("Es quien se maneja")} value={Boolean(one.lead)} onChange={(on) => run("characters.lead", { id, on })} />}
    {clips !== null && clips.length > 0 && <details className="pce-studio-section" open><summary>{t("Gestos para la historia")} ({gestures.length})</summary>
      <ul className="pce-studio-things" aria-label={t("Gestos para la historia")}>{gestures.map(([name, gesture]) => <li key={name}><button type="button" title={gesture.clip} onClick={() => { look(gesture.clip); if (one.lead || rooms.includes(desk.sceneId)) run("characters.play", { id, name }); }}><i aria-hidden style={{ background: "none" }}>▶</i><span>{name}</span><small>{gesture.seconds} s</small></button><button type="button" aria-label={`${t("Quitar")} ${name}`} onClick={() => run("characters.gesture", { id, name, remove: true })}>×</button></li>)}</ul>
      {spare.length > 0 && <Pick label={t("Añadir")} value="" first={t("Elige cuál…")} options={spare.map(({ name }) => ({ id: name, label: name.split("|").pop()! }))} onChange={(name) => { const found = spare.find((each) => each.name === name); if (found) { look(name); run("characters.gesture", { id, clip: name, seconds: found.seconds }); } }} />}
      <p>{t("En «Historia», el paso «Animar» los pide por su nombre.")}</p></details>}
    <button type="button" className="pce-studio-slight" onClick={() => run("characters.remove", { id })}>{t("Quitarlo del juego")}</button>
  </div>;
}
