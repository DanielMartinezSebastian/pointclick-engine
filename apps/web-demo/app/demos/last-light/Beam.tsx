"use client";
// The light of the lighthouse as it turns. Nothing of it is painted: for every pixel it is known which way it is from the lamp, and from that, whether the beam points there, whether a bar
// of the cage stands in between, and how the thing that is there faces it. So the shadows of the bars go over the walls, the floor and the rain, and the rocks out at sea show their
// relief as it goes by. It is pixel art like the rest: few steps of light, the pattern of the game between one and the next, and the pace of a drawing.
import { useEffect, useMemo, useRef } from "react";
import { type Mesh, NearestFilter, TextureLoader, type IUniform, type MeshBasicMaterial, type Object3D, Vector2, Vector4 } from "three";
import { getPauseState, getWorldState, useSceneStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import { getSceneAnimationState } from "@pointclick-engine/engine-core/advanced";
import { CAGE_AT, COAST, LANTERN_ROOM, LENS, OPTIC_TURNS, opticAt, ROOMS } from "../../../demo-content/last-light";
import { ROOT } from "../../../demo-content/last-light/robot";
import { getStudioOverrides, lightPasses, ORDERED_DITHER, PicturePass } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { corner, feet, onScreen } from "./screen";

/** Seconds per turn. The beam points at the camera once a turn, slowly: it dazzles, it does not flash. */
const TURN = 12, /** After everything; and what falls on things, right after the scenery and before whoever walks there. */ ORDER = 15000, ON_THINGS = -99, /** How long the lamp takes to reach its full light, once it catches. */ WARM_UP = 0.4, /** How long it stays looking at the camera, and how long it takes to reach its pace. */ HOLD = 2.4, GATHER = 1.8, /** Times a second that it moves. */ PACE = 12;
/** Which way the ship is when the beam goes over her: across the picture, and towards whoever looks. */
const SHIP = { name: "scene-sprite:ship", across: 0.72, towards: -0.69 }, STEPS = 6;
/** Seconds in which the ship gets out of reach of the light once she leaves, and how much darker than the air around her she is then. */
const OUT_OF_REACH = 2.5, DIM = 0.45;
/** What the glass loses when the lamp is out. */
const OUT: [number, number, number] = [-92, -84, -70];

const SHARED = /* glsl */ `
uniform vec2 uLens, uSize, uCorner, uRoom;
uniform float uAngle, uPower;
/** From 0 to 1, how far the ship is on her way out: on her side, the beam dies before it gets to her. */
uniform float uAway;
${ORDERED_DITHER}
const float PI = 3.14159265;
/** From the lamp to the wall, in pixels of the room. */
const float WALL = 185.0;
/** The bars of the cage, as they were modelled (\`last-light-optic.mjs\`): how many, and where the first one is. */
const float BARS = 14.0, FIRST_BAR = PI / 14.0;

float off(float angle) { return mod(angle - uAngle + PI, 2.0 * PI) - PI; }
/** What a bar lets through towards \`angle\`. */
float bars(float angle) { float step_ = 2.0 * PI / BARS, from = abs(mod(angle - FIRST_BAR + step_ * 0.5, step_) - step_ * 0.5); return smoothstep(0.045, 0.075, from); }
/** How much light leaves the lamp towards \`angle\`: the beam, and what spills around it on the side it looks at. */
float beam(float angle) { float a = off(angle) / 0.27; return exp(-a * a); }
float spill(float angle) { return smoothstep(-0.2, 1.0, cos(off(angle))); }
`;

/** What the light does to things: it takes the colour of each one. */
const ON_THINGS_SHADER = /* glsl */ `
${SHARED}
uniform sampler2D uPainting, uRelief, uStones0, uStones1;
/** Where each group of rocks is in the picture: its corner and its size. */
uniform vec4 uStonesAt0, uStonesAt1;

vec3 relief(vec4 texel) { return normalize(texel.xyz * 2.0 - 1.0); }
/** What a rock gives back: its normal, or nothing if there is none here. */
vec4 stone(sampler2D map, vec4 at, vec2 p) { vec2 uv = (p - at.xy) / at.zw; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0); vec4 t = texture2D(map, vec2(uv.x, 1.0 - uv.y)); return t.a > 0.5 ? vec4(relief(t), 1.0) : vec4(0.0); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), room = p + uCorner, d = p - uLens, uv = vec2(room.x / uRoom.x, 1.0 - room.y / uRoom.y); float light = 0.0;
  vec4 painted = texture2D(uPainting, uv);
  if (painted.a > 0.5) {
    vec3 n = relief(texture2D(uRelief, uv)); float foot = 141.0 + 14.0 * pow(d.x / 176.0, 2.0);
    // The pedestal stands under the lamp, and is told by its brass.
    bool pedestal = abs(d.x) < 38.0 && room.y > 112.0 && painted.r - painted.b > 0.27;
    if (pedestal) light = spill(PI * 0.5) * 0.22;
    else if (room.y > foot) {
      // The floor: only what spills gets there, and it draws the bars on it, longer the further they go.
      float z = (room.y - 155.0) * (room.y < 155.0 ? 13.0 : 5.0), far = length(vec2(d.x, z)), angle = atan(z, d.x), rise = 70.0 / far;
      light = (spill(angle) * 0.5 + beam(angle) * 0.75) * bars(angle) * exp(-rise * rise * 2.2) * exp(-far / 260.0) * (0.75 + 0.5 * n.y) * smoothstep(30.0, 52.0, far) * 1.5;
    } else {
      // The wall, the frames of the windows and the dome: a drum around the lamp.
      float x = clamp(d.x, -WALL + 1.0, WALL - 1.0), z = -sqrt(WALL * WALL - x * x), angle = atan(z, x), rise = d.y / WALL;
      vec3 to = normalize(vec3(-x, d.y, -z * 0.8)); float facing = max(0.0, dot(n, to));
      light = (beam(angle) * exp(-rise * rise * 9.0) * 0.62 + spill(angle) * 0.12) * bars(angle) * (0.25 + 1.0 * facing);
    }
  } else {
    vec4 rock = stone(uStones0, uStonesAt0, p); if (rock.a < 0.5) rock = stone(uStones1, uStonesAt1, p);
    float gone = d.x > 0.0 ? 1.0 - 0.8 * uAway : 1.0;
    if (rock.a > 0.5) {
      // Rough stone: what looks at the lamp lights up, and the rest stays in its own shadow.
      float x = d.x * 2.1, angle = atan(-420.0, x); vec3 to = normalize(vec3(-x, 90.0, 300.0));
      light = beam(angle) * mix(1.0, bars(angle), 0.8) * pow(max(0.0, dot(rock.xyz, to)), 1.6) * 2.6;
    } else {
      // The sea: the closer to the horizon, the further away. It gives the light back in strokes.
      float down = room.y - 86.0;
      if (down > 0.0) { float z = -(WALL + 1500.0 / (down + 1.5)), x = d.x * -z / 260.0, angle = atan(z, x), stroke = 0.45 + 0.55 * sin(p.x / 6.0 + p.y * 1.9 + floor(uAngle * 9.0)) * sin(p.y * 0.9 - p.x / 19.0); light = beam(angle) * mix(1.0, bars(angle), 0.45) * max(0.0, stroke) * exp(z / 900.0) * 0.36 * gone; }
    }
  }
  float n = floor(min(light * uPower, 1.0) * 5.0 + coarsely(p) * 0.92) / 5.0;
  gl_FragColor = vec4(vec3(1.0, 0.84, 0.55) * n, 1.0);
}`;

/** What is seen of the light in the air, and in the eye. */
const IN_THE_AIR_SHADER = /* glsl */ `
${SHARED}
/** The half of the cage that is before the lamp, and where it is. */
uniform sampler2D uCage, uPainting;
uniform vec4 uCageAt;

/** What each step of light adds: cold and thin in the air, brass where it thickens, almost white at the heart. */
vec3 ramp(float n) {
  return n < 0.5 ? vec3(0.0) : n < 1.5 ? vec3(0.055, 0.085, 0.085) : n < 2.5 ? vec3(0.15, 0.17, 0.14) : n < 3.5 ? vec3(0.34, 0.31, 0.21) : n < 4.5 ? vec3(0.62, 0.54, 0.34) : vec3(1.0, 0.94, 0.74);
}

/**
 * The damp air: everything that is lit along the line that goes from the eye through this pixel. It is added up by directions from the lamp, so that the shadow of each bar is as sharp
 * close by as far away. \`solid\`: there is a wall behind; what is beyond it is not seen.
 */
float air(vec2 d, bool solid) {
  float sum = 0.0, across = abs(d.x) < 0.75 ? 0.75 : d.x; bool behind = length(d) < 24.0;
  for (int i = 0; i < 30; i++) {
    float turn = (float(i) + 0.5) / 30.0 * 1.3 - 0.65, angle = uAngle + turn, c = cos(angle), s = sin(angle); if (across * c <= 0.0) continue;
    float far = across / c; if (far < 14.0 || far > 620.0 || (solid && s < 0.0 && far > WALL) || (behind && s < 0.0)) continue;
    // What comes goes a little down in the picture, and what goes away, up.
    float rise = (d.y - far * s * 0.13) / (far + 34.0), wide = turn / 0.27;
    sum += exp(-wide * wide) * bars(angle) * exp(-rise * rise * 95.0) * exp(-far / 520.0) * (1.0 + 0.4 * s);
  }
  return sum * (behind ? 0.2 : 1.0) * (1.3 / 30.0) * 12.0 / pow(abs(across) + 6.0, 0.3) * (d.x > 0.0 ? 1.0 - 0.8 * uAway * smoothstep(24.0, 78.0, d.x) : 1.0);
}

/** What a camera sees when a beam looks at it: discs of light, a star of thin rays, and a streak from side to side. Never a blur. */
float glare(vec2 p, float across, float towards) {
  float g = smoothstep(0.86, 0.995, towards); if (g <= 0.0) return 0.0;
  vec2 d = p - floor(uLens + vec2(across * 24.0, 0.0)); float r = length(d), light = r < 15.0 ? 1.2 : 0.95 * exp(-(r - 15.0) / 26.0), size = 34.0 + 62.0 * g;
  // Downwards they are cut short: under the lamp there is a floor, not a sky.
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
/** The bull's-eye of the optic, lit from inside: a disc that turns with it, with its rings. */
float glass(vec2 d, float across, float towards) {
  if (towards < 0.04) return 0.0; vec2 e = vec2((d.x - across * 12.0) / max(0.12, towards), d.y); float r = length(e); if (r > 20.5) return 0.0;
  return 0.14 + 0.26 * step(0.0, cos(r * 1.05)) + 0.85 * exp(-r * r / 34.0);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), d = p - uLens, room = p + uCorner; float across = cos(uAngle), towards = sin(uAngle);
  float dazzle = glare(p, across, towards), light = max(max(air(d, texture2D(uPainting, vec2(room.x / uRoom.x, 1.0 - room.y / uRoom.y)).a > 0.5), glass(d, across, towards)), dazzle);
  // Its brass stands before the lamp, dark against the light.
  vec2 cage = (p - uCageAt.xy) / uCageAt.zw; if (cage.x > 0.0 && cage.y > 0.0 && cage.x < 1.0 && cage.y < 1.0 && texture2D(uCage, vec2(cage.x, 1.0 - cage.y)).a > 0.5) light *= dazzle > 0.9 ? 0.6 : 0.25;
  // The closer it is to looking at whoever is there, the less it matters what is behind.
  vec3 lit = ramp(floor(min(light * uPower, 1.0) * 5.0 + coarsely(p) * 0.92));
  gl_FragColor = vec4(lit * mix(0.62, 1.0, clamp(dazzle, 0.0, 1.0)) + ghosts(p, across, towards) * uPower, 1.0);
}`;

export function Beam({ still }: { /** For whoever prefers less movement, it does not turn or dazzle. */ still: boolean }) {
  const seen = useSceneStore((s) => s.sceneId === LANTERN_ROOM), lit = useWorldStateStore((s) => Boolean(s.flags.lens)), trying = useWorldStateStore((s) => Boolean(s.flags["lens.trying"]));
  const dark = seen && !lit && !trying;
  // Out, its glass is as dark as the room. It is given back to the engine on leaving.
  useEffect(() => { if (dark) getSceneAnimationState().setPoses({ optic: { ...opticAt(OPTIC_TURNS / 4), tone: OUT } }); }, [dark]);
  useEffect(() => { if (seen) return () => getSceneAnimationState().setPoses({ optic: undefined }); }, [seen]);
  return seen && (lit || trying) ? <Light key={String(lit)} still={still} lit={lit} /> : null;
}

/** How much it has turned `t` seconds after it was lit: it looks straight at whoever is there for a while, and then it gathers pace. */
const turned = (t: number) => { const on = Math.max(0, t - HOLD); return ((on - GATHER * (1 - Math.exp(-on / GATHER))) / TURN) * Math.PI * 2; };
/** The coughs of a lamp that does not quite catch, from 0 to 1. */
const cough = (t: number) => [0.25, 0.8, 0.45, 0.95, 0.35, 0.7][Math.floor(t * 14) % 6]!;
const picture = (name: string): IUniform => ({ value: new TextureLoader().load(`${ROOT}/${name}.png`, (t) => { t.magFilter = t.minFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }) });

/** `lit`: for good. If not, it is trying, and it does not turn. */
function Light({ still, lit: caught }: { still: boolean; lit: boolean }) {
  const time = useRef(0), shown = useRef(-1);
  const { shared, onThings, inTheAir } = useMemo(() => {
    const uniforms: Record<string, IUniform> = {
      uLens: { value: new Vector2() }, uSize: { value: new Vector2(1, 1) }, uCorner: { value: new Vector2() }, uRoom: { value: new Vector2(...ROOMS[LANTERN_ROOM]!.size) }, uAngle: { value: Math.PI / 2 }, uPower: { value: 0 }, uAway: { value: 0 },
      uPainting: picture("lantern-room"), uRelief: picture("lantern-room-normal"), uStones0: picture(`coast/${COAST[0].name}-normal`), uStones1: picture(`coast/${COAST[1].name}-normal`), uStonesAt0: { value: new Vector4() }, uStonesAt1: { value: new Vector4() }, uCage: picture("optic/cage-front"), uCageAt: { value: new Vector4() },
    };
    // Twice over things: on what is as dark as a rock at night, once is too little.
    return { shared: uniforms, onThings: [lightPasses(uniforms, ON_THINGS_SHADER)[0], lightPasses(uniforms, ON_THINGS_SHADER)[0]], inTheAir: [lightPasses(uniforms, IN_THE_AIR_SHADER)[1]] };
  }, []);
  useEffect(() => () => { for (const { value } of Object.values(shared)) if (value?.isTexture) value.dispose(); }, [shared]);
  const ship = useRef<Object3D | null>(null), away = useRef(0);
  useEffect(() => () => { if (ship.current) ((ship.current as Mesh).material as MeshBasicMaterial).color.set(1, 1, 1); }, []);
  return <>
    <PicturePass materials={onThings} renderOrder={ON_THINGS} onFrame={(uniforms, { scene }, delta) => {
      if (!getPauseState().paused && getStudioOverrides().time) time.current += Math.min(delta, 0.1);
      const t = time.current, set = (name: string, ...values: number[]) => (uniforms[name]!.value as Vector4).set(...(values as [number, number, number, number]));
      (uniforms.uLens!.value as Vector2).set(...onScreen(LENS)); (uniforms.uCorner!.value as Vector2).set(...corner());
      set("uCageAt", ...onScreen(CAGE_AT.at), ...CAGE_AT.size); COAST.forEach(({ at, size, depth }, i) => set(`uStonesAt${i}`, ...onScreen(at, depth), ...size));
      // It is lit looking at the camera, and then comes round.
      const angle = still && caught ? 0.12 : Math.PI / 2 + (caught ? turned(Math.floor(t * PACE) / PACE) : 0), power = caught ? Math.min(1, 0.35 + t / WARM_UP) * (still ? 0.75 : 1) : cough(still ? 0 : t) * 0.8;
      uniforms.uAngle!.value = angle; uniforms.uPower!.value = power;
      // The optic turns with its light.
      const turn = ((Math.round((angle / (Math.PI * 2)) * OPTIC_TURNS) % OPTIC_TURNS) + OPTIC_TURNS) % OPTIC_TURNS;
      if (turn !== shown.current) { shown.current = turn; getSceneAnimationState().setPoses({ optic: opticAt(turn) }); }
      // How much of the beam goes by the robot, who is on this side of the lamp: the lights of the engine do the rest.
      { const { x: lx, y: ly } = uniforms.uLens!.value as Vector2, [x, y] = feet(), dx = (x - lx) / 110, dy = Math.max(0.15, (y - ly - 60) / 34), far = Math.hypot(dx, dy), facing = (Math.cos(angle) * dx + Math.sin(angle) * dy) / far, level = still ? 1 : Math.round(Math.min(1, Math.max(0, (facing - 0.6) / 0.36)) * 3); if (getWorldState().flags.beam !== level) getWorldState().setFlag("beam", level); }
      { const { flags } = getWorldState(), step = Math.min(delta, 0.1) / OUT_OF_REACH; away.current = Math.max(0, Math.min(1, away.current + (flags["ship.leaving"] && !flags["ship.gone"] ? step : -step))); uniforms.uAway!.value = away.current; }
      if (!ship.current?.parent) ship.current = scene.getObjectByName(SHIP.name) ?? null;
      if (ship.current) {
        const facing = Math.cos(angle) * SHIP.across + Math.sin(angle) * SHIP.towards, near = Math.min(1, Math.max(0, (facing - 0.7) / 0.28)), sign = still ? 0 : (Math.round(near * near * (3 - 2 * near) * STEPS) / STEPS) * power;
        ((ship.current as Mesh).material as MeshBasicMaterial).color.setRGB(...([1.9, 1.6, 1] as const).map((full) => 1 + sign * (full + (-DIM - full) * away.current)) as [number, number, number]);
      }
    }} />
    <PicturePass materials={inTheAir} renderOrder={ORDER} />
  </>;
}
