"use client";
// The light of the lighthouse as it turns: a beam that widens as it comes round, and what a camera sees when it points at it. It is pixel art like the rest: six steps
// of light in the colours of a ramp, a pattern of 4 x 4 between one and the next, hard edges, and it moves at the pace of a drawing. One pass over a canvas of 320 x 180, without
// textures or noise: it costs less than a sprite sheet.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, NearestFilter, PlaneGeometry, TextureLoader, type MeshBasicMaterial, type Object3D, type ShaderMaterial, Vector2 } from "three";
import { getPauseState, getWorldState, useSceneStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import { LANTERN_ROOM, LENS, ROOMS } from "../../../demo-content/last-light";
import { ROOT } from "../../../demo-content/last-light/robot";
import { lightPasses } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { corner, feet, onScreen } from "./screen";

/** Seconds per turn. The beam points at the camera once a turn, slowly: it dazzles, it does not flash. */
const TURN = 10, ORDER = 15000, /** How long the lamp takes to reach its full light, once it catches. */ WARM_UP = 0.4, /** How long it stays looking at the camera, and how long it takes to reach its pace. */ HOLD = 2.4, GATHER = 1.8, /** Times a second that it moves. */ PACE = 12;

/** What is out at sea and gets the light as a beam goes by, and which way the beam goes when it is seen over it: across the picture, and towards
 * whoever looks. */
const LIT = [["scene-sprite:ship", 0.98, 0.2], ["scene-sprite:rocks", -0.98, 0.2], ["scene-sprite:rocks-small", -0.95, 0.31]] as const;
/** Few steps, as with everything that is drawn here. */
const STEPS = 6;
/** Seconds in which the ship gets out of reach of the light once she leaves, and how much darker than the air around her she is then. */
const OUT_OF_REACH = 2.5, DIM = 0.45;

const FRAGMENT = /* glsl */ `
uniform vec2 uLens, uSize, uCorner, uRoom;
/** The brass in front of the glass. */
uniform sampler2D uFrame;
uniform float uAngle, uPower;
/** From 0 to 1, how far the ship is on her way out: on her side, the beam dies before it gets to her. */
uniform float uAway;
/** Which of the two passes it is: what the light does to things, or what is seen of it in the air. */
uniform bool uAir;

/** The order in which the pixels of a 4 x 4 cell light up, from 0 to 1: between two steps of light there is a pattern, not a third colour. */
float order(vec2 p) { vec2 c = mod(floor(p), 4.0), h = mod(c, 2.0), q = floor(c / 2.0); return (4.0 * (2.0 * abs(h.x - h.y) + h.y) + 2.0 * abs(q.x - q.y) + q.y + 0.5) / 16.0; }
/** What each step of light adds: cold and thin in the air, brass where it thickens, almost white at the heart. */
vec3 ramp(float n) {
  return n < 0.5 ? vec3(0.0) : n < 1.5 ? vec3(0.055, 0.085, 0.085) : n < 2.5 ? vec3(0.15, 0.17, 0.14) : n < 3.5 ? vec3(0.34, 0.31, 0.21) : n < 4.5 ? vec3(0.62, 0.54, 0.34) : vec3(1.0, 0.94, 0.74);
}

/** One beam: how much of it points across the picture (with its sign), and how much towards whoever looks. It is a wedge with a heart. */
float beam(vec2 d, float across, float towards) {
  float along = d.x * sign(across), reach = abs(across); if (along < 0.0) return 0.0;
  float wide = 3.0 + along * (0.05 + 0.30 * pow(1.0 - reach, 1.5)), off = abs(d.y - along * 0.03 * max(towards, 0.0)) / wide;
  float body = off < 0.34 ? 1.0 : off < 0.72 ? 0.62 : off < 1.15 ? 0.30 : 0.0, far = exp(-along / (70.0 + 330.0 * reach)) * (d.x > 0.0 ? 1.0 - 0.82 * uAway * smoothstep(24.0, 78.0, along) : 1.0);
  // Light scatters forwards: the beam that comes is brighter than the one that goes.
  return body * far * (towards > 0.0 ? 0.72 + 0.4 * towards : 0.55 + 0.2 * towards) * smoothstep(0.0, 0.16, reach);
}

/** What a camera sees when a beam looks at it: discs of light, a star of thin rays, and a streak from side to side. Never a blur. */
float glare(vec2 p, float across, float towards) {
  float g = smoothstep(0.86, 0.995, towards); if (g <= 0.0) return 0.0;
  vec2 d = p - floor(uLens + vec2(across * 24.0, 0.0)); float r = length(d), light = r < 15.0 ? 1.2 : 0.95 * exp(-(r - 15.0) / 26.0), size = 34.0 + 62.0 * g;
  // Downwards they are cut short: under the lens there is a floor, not a sky.
  float fall = d.y > 0.0 ? size * 0.4 : size;
  // Eight rays: four long ones, straight and on the diagonal, one pixel wide at the tip.
  vec2 e = abs(d), t = abs(vec2(d.x - d.y, d.x + d.y)) * 0.7071; float straight = min(e.x, e.y), diagonal = min(t.x, t.y);
  if (e.x > e.y && straight < 2.2 * (1.0 - r / (size * 1.5)) + 0.4 && r < size * 1.5) light = max(light, 0.95 - 0.55 * r / (size * 1.5)); if (e.y >= e.x && straight < 1.8 * (1.0 - r / fall) + 0.4 && r < fall) light = max(light, 0.85 - 0.55 * r / fall); if (diagonal < 1.8 * (1.0 - r / fall) + 0.3 && r < fall) light = max(light, 0.75 - 0.5 * r / fall);
  if (e.y < 0.9) light = max(light, 0.62 - 0.4 * e.x / 240.0);
  return light * g;
}
/** A reflection in the lens of the camera: a ring and every other pixel inside. */
vec3 ghost(vec2 p, vec2 at, float radius, vec3 tint) { float r = length(p - floor(at)); return r > radius ? vec3(0.0) : r > radius - 1.3 ? tint : mod(p.x - 0.5 + p.y - 0.5, 2.0) < 0.5 ? tint * 0.55 : vec3(0.0); }
vec3 ghosts(vec2 p, float across, float towards) {
  float g = step(0.95, towards); if (g <= 0.0) return vec3(0.0); vec2 source = uLens + vec2(across * 24.0, 0.0), line = vec2(uSize.x * 0.5, uSize.y * 0.62) - source;
  return ghost(p, source + line * 1.25, 13.0, vec3(0.10, 0.24, 0.20)) + ghost(p, source + line * 1.62, 5.0, vec3(0.18, 0.24, 0.32)) + ghost(p, source + line * 2.6, 8.0, vec3(0.24, 0.19, 0.30)) + ghost(p, source + line * 0.55, 5.0, vec3(0.34, 0.22, 0.12));
}

/** The glass itself: its rings catch the light where the lamp is turning. */
float prisms(vec2 d, float across, float towards) {
  // Each lamp has its back in the housing that turns them: it is seen when it looks this way, coming out from behind its edge.
  float open = smoothstep(0.0, 0.6, towards); if (open <= 0.0) return length(d / vec2(40.0, 58.0)) > 0.95 ? 0.0 : 0.08;
  if (length(d / vec2(40.0, 58.0)) > 0.95) return 0.0; float ring = step(0.0, cos(length(d * vec2(1.0, 0.86)) * 0.95)), spot = exp(-pow((d.x - across * 20.0) / 15.0, 2.0) - pow(d.y / 34.0, 2.0));
  float lamp = length(d - vec2(across * 14.0, 0.0)) < 6.5 && (d.x - across * 14.0) * sign(across) > 6.5 * (1.0 - 2.0 * open) ? 0.7 : 0.0;
  return 0.08 + spot * (0.22 + 0.34 * ring) * open + lamp;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), d = p - uLens; float across = cos(uAngle), towards = sin(uAngle);
  // The lamp is inside: its brass stands before it, dark against the light, and the beam comes out through the glass.
  float brass = texture2D(uFrame, vec2((p.x + uCorner.x) / uRoom.x, 1.0 - (p.y + uCorner.y) / uRoom.y)).a; bool within = length(d / vec2(41.0, 60.0)) < 1.0;
  float lamp = prisms(d, across, towards), dazzle = glare(p, across, towards), light = max(max(beam(d, across, towards), lamp), dazzle);
  // Of the beam that goes away, nothing is seen until it is past the housing.
  if (within && abs(d.x) < 20.0) light = max(lamp, dazzle);
  if (within && brass > 0.5) light = max(light * (dazzle > 0.9 ? 0.55 : 0.22), 0.0);
  // The closer it is to looking at whoever is there, the less it matters what is behind.
  vec3 lit = ramp(floor(min(light * uPower, 1.0) * 5.0 + order(p) * 0.92));
  gl_FragColor = vec4(uAir ? lit * mix(0.56, 1.0, clamp(dazzle, 0.0, 1.0)) + ghosts(p, across, towards) * uPower : min(lit * 1.7, 1.0), 1.0);
}`;

export function Beam({ still }: { /** For whoever prefers less movement, it does not turn or dazzle. */ still: boolean }) {
  const seen = useSceneStore((s) => s.sceneId === LANTERN_ROOM), lit = useWorldStateStore((s) => Boolean(s.flags.lens)), trying = useWorldStateStore((s) => Boolean(s.flags["lens.trying"]));
  return seen && (lit || trying) ? <Light key={String(lit)} still={still} lit={lit} /> : null;
}

/** How much it has turned `t` seconds after it was lit: it looks straight at whoever is there for a while, and then it gathers pace. */
const turned = (t: number) => { const on = Math.max(0, t - HOLD); return ((on - GATHER * (1 - Math.exp(-on / GATHER))) / TURN) * Math.PI * 2; };
/** The coughs of a lamp that does not quite catch, from 0 to 1. */
const cough = (t: number) => [0.25, 0.8, 0.45, 0.95, 0.35, 0.7][Math.floor(t * 14) % 6]!;

/** `lit`: for good. If not, it is trying, and it does not turn. */
function Light({ still, lit: caught }: { still: boolean; lit: boolean }) {
  const mesh = useRef<Mesh>(null), time = useRef(0);
  const { geometry, materials } = useMemo(() => ({
    geometry: new PlaneGeometry(2, 2),
    materials: lightPasses({ uFrame: { value: new TextureLoader().load(`${ROOT}/lens-frame.png`, (t) => { t.magFilter = t.minFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }) }, uCorner: { value: new Vector2() }, uRoom: { value: new Vector2(...ROOMS[LANTERN_ROOM]!.size) }, uLens: { value: new Vector2() }, uSize: { value: new Vector2(1, 1) }, uAngle: { value: 0 }, uPower: { value: 0 }, uAway: { value: 0 } }, FRAGMENT),
  }), []);
  useEffect(() => () => { geometry.dispose(); materials[0].uniforms.uFrame!.value.dispose(); materials.forEach((m) => m.dispose()); }, [geometry, materials]);
  const lit = useRef(new Map<string, Object3D>()), away = useRef(0);
  useEffect(() => { const all = lit.current; return () => { for (const one of all.values()) ((one as Mesh).material as MeshBasicMaterial).color.set(1, 1, 1); all.clear(); }; }, []);
  useFrame(({ gl, scene }, delta) => {
    if (!getPauseState().paused) time.current += Math.min(delta, 0.1);
    const { uniforms } = mesh.current!.material as ShaderMaterial, t = time.current;
    gl.getDrawingBufferSize(uniforms.uSize!.value); uniforms.uLens!.value.set(...onScreen(LENS)); uniforms.uCorner!.value.set(...corner());
    // It is lit looking at the camera, and then comes round.
    uniforms.uAngle!.value = still && caught ? 0.12 : Math.PI / 2 + (caught ? turned(Math.floor(t * PACE) / PACE) : 0); uniforms.uPower!.value = caught ? Math.min(1, 0.35 + t / WARM_UP) * (still ? 0.75 : 1) : cough(still ? 0 : t) * 0.8;
    const angle = uniforms.uAngle!.value as number;
    // How much of a beam goes by the robot, who is on this side of the lens: the lights of the engine do the rest.
    { const lens = uniforms.uLens!.value as Vector2, [x, y] = feet(), dx = (x - lens.x) / 110, dy = Math.max(0.15, (y - lens.y - 60) / 34), far = Math.hypot(dx, dy), facing = (Math.cos(angle) * dx + Math.sin(angle) * dy) / far, level = still ? 1 : Math.round(Math.min(1, Math.max(0, (facing - 0.6) / 0.36)) * 3); if (getWorldState().flags.beam !== level) getWorldState().setFlag("beam", level); }
    { const { flags } = getWorldState(), step = Math.min(delta, 0.1) / OUT_OF_REACH; away.current = Math.max(0, Math.min(1, away.current + (flags["ship.leaving"] && !flags["ship.gone"] ? step : -step))); uniforms.uAway!.value = away.current; }
    for (const [name, across, towards] of LIT) {
      let one = lit.current.get(name); if (!one?.parent) { one = scene.getObjectByName(name); if (!one) continue; lit.current.set(name, one); }
      const facing = Math.cos(angle) * across + Math.sin(angle) * towards, near = Math.min(1, Math.max(0, (facing - 0.66) / 0.3)), sign = still ? 0 : Math.round(near * near * (3 - 2 * near) * STEPS) / STEPS * (uniforms.uPower!.value as number);
      ((one as Mesh).material as MeshBasicMaterial).color.setRGB(...([1.9, 1.6, 1] as const).map((full) => 1 + sign * (name === "scene-sprite:ship" ? full + (-DIM - full) * away.current : full)) as [number, number, number]);
    }
  });
  return <>{materials.map((material, i) => <mesh key={i} ref={i ? undefined : mesh} geometry={geometry} material={material} renderOrder={ORDER + i} frustumCulled={false} raycast={() => null} />)}</>;
}
