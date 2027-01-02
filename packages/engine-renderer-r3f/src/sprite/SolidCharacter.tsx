"use client";

import { useMemo, useRef, useState, type ComponentType } from "react";
import { AnimationMixer, LoopOnce, LoopRepeat, MathUtils, Mesh, Vector3, type AnimationAction, type Group } from "three";
import { useSceneStore, type GameCharacter } from "@pointclick-engine/engine-core";
import { useCharacterStore } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";
import { actorRenderOrder } from "../scene/cameraFollow";
import { loadSceneModel, type LoadedSceneModel } from "../scene/modelLoader";
import { amongPlanes, isPainted, setOrder } from "../scene/paintedOrder";
import { DEFAULT_CHARACTER_SIZE, type CharacterClip, type CharacterDefinition, type CharacterModelProps } from "./character";
import { onTheSpot, turnTo, walkRate } from "./clipMotion";
import { modelCharacter, PLACEHOLDER_CHARACTER } from "./placeholder";

const HEADING = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 } as const;
/** Seconds from a clip to the next one. */
const FADE = 0.2;
/** Less than this, in their own heights per second, is not going anywhere. */
const STILL = 0.05;

interface Playing { mixer: AnimationMixer; now: AnimationAction | null; /** What was asked for. */ asked: string | undefined; known: Map<string, AnimationAction> }

/** Somebody of the content: their GLB, with the clip of each moment, looking where they go. */
function Solid({ id, moving, running = false, facing, speaking, action, scale }: CharacterModelProps & { id: string }) {
  const who = useCharacterStore((s) => s.characters[id]), src = who?.src, painted = useSceneStore((s) => isPainted(s.scene));
  const [model, setModel] = useState<LoadedSceneModel | null>(null), object = useMemo(() => model?.copy() ?? null, [model]), body = useRef<Group>(null), playing = useRef<Playing | null>(null);
  useEffect(() => { if (src === undefined) return; let gone = false; loadSceneModel(src).then((made) => { if (!gone) setModel(made); }, (error: unknown) => console.warn(`[characters] ${src}`, error)); return () => { gone = true; }; }, [src]);
  useEffect(() => { object?.traverse((node) => { if (node instanceof Mesh) { node.castShadow = true; node.receiveShadow = true; } }); }, [object]);
  useEffect(() => (object && painted ? amongPlanes(object) : undefined), [object, painted]);
  useEffect(() => { if (!object) return; const mixer = new AnimationMixer(object); playing.current = { mixer, now: null, asked: undefined, known: new Map() }; return () => { mixer.stopAllAction(); playing.current = null; }; }, [object]);

  const { clips = {}, actions, turn = 0, pace, runPace } = who ?? {}, rest = clips.idle ?? clips.walk, gesture = action !== null ? actions?.[action]?.clip : undefined, walks = !gesture && moving && clips.walk !== undefined, runs = walks && running && clips.run !== undefined;
  const wanted = gesture ?? (walks ? (runs ? clips.run : clips.walk) : speaking ? clips.talk ?? rest : rest), asked = gesture ? `once ${gesture}` : wanted;
  const track = useRef({ at: new Vector3(), fresh: true, speed: 0, heading: HEADING[facing] as number, facing }), here = useMemo(() => new Vector3(), []);
  useFrame((_, delta) => {
    const now = body.current, seen = track.current; if (!now || !object || !(delta > 0)) return;
    now.parent?.getWorldPosition(here); const dx = here.x - seen.at.x, dz = here.z - seen.at.z, gone = Math.hypot(dx, dz), tall = 2 * scale; seen.at.copy(here);
    // A jump (another room, a script that puts them elsewhere) is not a step.
    const speed = seen.fresh || gone > tall ? 0 : gone / delta; seen.speed = MathUtils.lerp(seen.speed, speed, 1 - Math.exp(-10 * delta));
    // They look where they go, also aslant; asked to look somewhere, they look there.
    if (moving && speed > tall * STILL) seen.heading = Math.atan2(dx, dz);
    else if (!moving && (seen.fresh || seen.facing !== facing || Math.abs(turnTo(seen.heading, HEADING[facing])) > Math.PI / 3)) seen.heading = HEADING[facing];
    seen.facing = facing;
    const aim = seen.heading + MathUtils.degToRad(turn); now.rotation.y = seen.fresh ? aim : now.rotation.y + turnTo(now.rotation.y, aim) * (1 - Math.exp(-12 * delta)); seen.fresh = false;
    if (painted) setOrder(object, actorRenderOrder(useSceneStore.getState().scene, here.z));

    const play = playing.current; if (!play || !model) return;
    if (play.asked !== asked) {
      play.asked = asked; let next = wanted === undefined ? null : play.known.get(wanted) ?? null;
      if (!next && wanted !== undefined) { const found = model.clips.find(({ name }) => name === wanted); if (found) { next = play.mixer.clipAction(wanted === clips.walk || wanted === clips.run ? onTheSpot(found, object) : found); play.known.set(wanted, next); } }
      if (next) { next.reset().setLoop(gesture ? LoopOnce : LoopRepeat, gesture ? 1 : Infinity); next.clampWhenFinished = true; next.play(); }
      if (next !== play.now) { play.now?.fadeOut(FADE); if (play.now) next?.fadeIn(FADE); play.now = next; }
    }
    // Whoever has nothing to rest with stands as they begin to walk.
    if (play.now) play.now.timeScale = walks ? walkRate(seen.speed, tall, runs ? runPace : pace) : !gesture && wanted === clips.walk && clips.idle === undefined ? 0 : 1;
    play.mixer.update(delta);
  });
  return object && model && <group ref={body} name={`character:${id}`} scale={(2 * scale) / (model.size[1] || 1)}><primitive object={object} /></group>;
}

const made = new Map<string, ComponentType<CharacterModelProps>>();
/** The same one for the same name: who is being edited is not taken away and brought back at each change. */
function bodyOf(id: string): ComponentType<CharacterModelProps> { let one = made.get(id); if (!one) { one = function SolidCharacter(props: CharacterModelProps) { return <Solid id={id} {...props} />; }; made.set(id, one); } return one; }

/** What a script waits for: as many pictures as it takes, that nobody draws. */
const lasting = (seconds: number): CharacterClip => { const count = Math.max(1, Math.ceil(seconds)); return { frames: Array.from({ length: count }, () => PLACEHOLDER_CHARACTER.clips.idle.frames[0]!), fps: count / Math.max(0.05, seconds) }; };
/** Somebody of the content, as the viewport knows its characters. Pure. */
export function solidCharacter({ id, src, scale = 1, actions }: GameCharacter): CharacterDefinition {
  return modelCharacter(id, bodyOf(id), { size: [DEFAULT_CHARACTER_SIZE[0] * scale, DEFAULT_CHARACTER_SIZE[1] * scale], modelFiles: [src], ...(actions ? { actions: Object.fromEntries(Object.entries(actions).map(([name, { seconds }]) => [name, lasting(seconds)])) } : {}) });
}
