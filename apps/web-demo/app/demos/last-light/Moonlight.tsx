"use client";
// The moon. Through the round window of the engine room, a shaft of light down to the floor, in flat steps and with some dust in it. On the pier, its
// path on the sea and a pool of light on the deck. The moon itself is in `MoonGlow`. When a cloud goes by, it all thins out; and so does the light that the robot gets, which is that of the engine (`moon`
// says how much there is, from 0 to 3).
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, NearestFilter, PlaneGeometry, type ShaderMaterial, TextureLoader, Vector2, type Texture } from "three";
import { getWorldState, useSceneStore } from "@pointclick-engine/engine-core";
import { lightningGlow } from "@pointclick-engine/engine-core/advanced";
import { getCameraFollowOffset, getLivingTime, SHADER_CHANCE } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { BOLTS, MOONS, ROOMS, type Moon } from "../../../demo-content/last-light";
import { lightPasses } from "./lightPasses";
import { corner, roomNow } from "./screen";

/** Over the room and under whoever is in it: it comes from behind them. */
const ORDER = -90, /** Times a second that the clouds are looked at. */ LOOKS = 4, /** What lightning is worth, in moons. */ STRIKE = 2.4;

const FRAGMENT = /* glsl */ `
uniform vec2 uSize, uCorner, uWindow, uFloor;
uniform float uLight, uTime, uHole;
/** Which of the two passes it is: what the light does to things, or what is seen of it in the air. */
uniform bool uAir;
/** On the pier there is no window: the moon itself. */
uniform bool uOpen;
/** The drawing of the pier, and the first and last rows of the top of its deck. */
uniform sampler2D uSolid;
uniform vec2 uRoom, uDeck;
/** What stands on the deck: its columns, and the row where it ends. */
uniform vec2 uPosts[4];
uniform float uFoot;
vec3 ramp(float n) { return n < 0.5 ? vec3(0.0) : n < 1.5 ? vec3(0.060, 0.095, 0.115) : n < 2.5 ? vec3(0.125, 0.185, 0.215) : n < 3.5 ? vec3(0.200, 0.280, 0.310) : vec3(0.320, 0.410, 0.430); }
/** Whether a line that goes through a point crosses the oval on the floor, with the point before it or inside. */
bool meets(vec2 q, vec2 dir, float size) { vec2 r = vec2(31.0, 8.0) * size, p = (q - uFloor) / r, w = dir / r; float a = dot(w, w), b = dot(p, w), c = dot(p, p) - 1.0; return c < 0.0 || (b < 0.0 && b * b >= a * c); }
${SHADER_CHANCE}
float hash(float n) { return hash11(n); }
/** Out in the open. It asks whether the pier is there. */
vec3 outside(vec2 q, bool solid) {
  float dies = 1.0 - 0.85 * smoothstep(110.0, 330.0, q.x);
  // On the deck, only on top of its planks: nothing on their edge, on the posts or under them.
  if (solid) {
    // A post takes, from top to bottom, the light of the place where it stands.
    bool post = false; if (q.y < uFoot && q.y > uFoot - 20.0) for (int i = 0; i < 4; i++) if (q.x >= uPosts[i].x && q.x < uPosts[i].y) post = true;
    if (!post && (q.y < uDeck.x || q.y > uDeck.y)) return vec3(0.0); vec2 e = (vec2(q.x, post ? uFoot : q.y) - uFloor) / vec2(170.0, 34.0); float on = dot(e, e); return ramp(on < 0.42 ? 2.0 : on < 1.0 ? 1.0 : 0.0) * dies * (uAir ? 0.35 : 5.0); }
  if (!uAir) return vec3(0.0);
  vec3 light = vec3(0.0);
  // Under the moon, the sea gives its light back: strokes of a few pixels that come and go, wider apart the closer they are.
  if (q.y > 106.0 && q.y < 150.0) {
    float near = (q.y - 106.0) / 44.0, tall = 2.0 + floor(near * 2.0), row = floor(q.y / tall), wide = 4.0 + floor(near * 7.0), cell = floor((q.x + hash(row) * 9.0) / wide), n = hash(row * 57.0 + cell), off = abs(q.x - uWindow.x) / (9.0 + near * 34.0);
    if (mod(floor(q.y), tall) < 1.0 && off < 1.0 && sin(uTime * (0.7 + n) + n * 40.0) > -0.1 + off * 1.0) light = max(light, ramp(off < 0.45 ? 4.0 : 3.0));
  }
  return light * dies;
}
void main() {
  if (uOpen) { vec2 at = floor(vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) + uCorner); gl_FragColor = vec4(outside(at, texture2D(uSolid, vec2(at.x + 0.5, uRoom.y - at.y - 0.5) / uRoom).a > 0.5) * uLight * 0.5, 1.0); return; }
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), q = p + uCorner, way = uFloor - uWindow, d = q - uWindow; float len = length(way), s = dot(d, way) / (len * len);
  // A cone that goes from the round opening to the oval it draws on the floor, with its heart: beam and floor are the same light.
  float wide = length(vec2(31.0 * way.y, 8.0 * way.x)) / len, half_ = mix(uHole, wide, clamp(s, 0.0, 1.0)), light = 0.0; vec2 dir = normalize(q - (uWindow - way * uHole / (wide - uHole))), f = (q - uFloor) / vec2(31.0, 8.0);
  // It is born on the curve of the opening: inside, there is only the night.
  float dust = 0.0; bool shaft = s > 0.0 && length(d) > uHole && meets(q, dir, 1.0); float on = dot(f, f);
  if (shaft) light = meets(q, dir, 0.55) && (on >= 1.0 || on < 0.3025) ? 0.52 : 0.28;
  // On the floor, where the window is drawn, so is the cross of its frame; not on the way there.
  if (on < 0.3025 && (abs((d.x * way.y - d.y * way.x) / len) < 1.3 || abs(q.y - uFloor.y) < 0.8)) light = max(0.0, light - 0.26);
  // Specks of dust, that only shine inside.
  if (shaft && on >= 1.0) for (float i = 0.0; i < 9.0; i += 1.0) { float life = uTime * (0.035 + 0.02 * hash(i)) + hash(i + 9.0), at = fract(life), off = (hash(i + 20.0) - 0.5) * 1.6; vec2 speck = uWindow + way * (0.22 + 0.73 * at) + vec2(way.y, -way.x) / len * half_ * (off + 0.08 * sin(uTime * 0.7 + i * 2.0)); if (floor(q) == floor(speck) && sin(uTime * 1.3 + i * 4.0) > -0.3) dust = 1.0; }
  vec3 lit = ramp(floor(light * 4.0 + 0.5)) * uLight;
  gl_FragColor = vec4(uAir ? max(lit * 0.42, ramp(dust * 4.0) * uLight) : min(lit * 3.4, 1.0), 1.0);
}`;

export function Moonlight() { const room = useSceneStore((s) => s.sceneId), moon = MOONS[room]; return moon ? <Light key={room} moon={moon} size={ROOMS[room]!.size} /> : null; }

type Sheet = { width: number; height: number; solid: Uint8Array };
/** Which pixels of a drawing are there. */
async function solidOf(url: string): Promise<Sheet> {
  const image = new Image(); image.src = url; await image.decode(); const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; const context = canvas.getContext("2d")!; context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height); return { width: canvas.width, height: canvas.height, solid: Uint8Array.from({ length: data.length / 4 }, (_, i) => (data[i * 4 + 3]! > 127 ? 1 : 0)) };
}

/** How much of the moon that is seen is behind the clouds, from 0 to 1: the same clouds, where they are now. */
function covered({ window: hole, clouds, moon }: Moon, sheets: readonly Sheet[]): number {
  const { at: [wx, wy], radius } = hole ?? moon, { kit } = roomNow(), [right, up] = getCameraFollowOffset(), t = getLivingTime() / 1000;
  // A layer that far moves with the camera, and with the wind.
  const shift = (depth: number): [number, number] => [Math.round(-depth * right / kit.UNIT), Math.round(depth * up / kit.UNIT)], [mx, my] = shift(moon.depth);
  const belts = sheets.map((sheet, i) => { const { at, depth, drift } = clouds[i]!, [cx, cy] = shift(depth); return { ...sheet, left: at[0] + cx + Math.round(drift * t * sheet.width), top: at[1] + cy }; });
  let seen = 0, hidden = 0;
  for (let y = wy - radius; y <= wy + radius; y++) for (let x = wx - radius; x <= wx + radius; x++) {
    if ((x - wx) ** 2 + (y - wy) ** 2 > radius ** 2 || (x - moon.at[0] - mx) ** 2 + (y - moon.at[1] - my) ** 2 > moon.radius ** 2) continue; seen++;
    if (belts.some(({ width, height, solid, left, top }) => { const row = y - top; return row >= 0 && row < height && solid[row * width + ((x - left) % width + width) % width] === 1; })) hidden++;
  }
  return seen ? hidden / seen : 0;
}

function solidTexture(url: string): Texture { return new TextureLoader().load(url, (t) => { t.magFilter = t.minFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }); }

function Light({ moon, size }: { moon: Moon; size: [number, number] }) {
  const mesh = useRef<Mesh>(null), sheets = useRef<Sheet[] | null>(null), state = useRef({ light: 0, wanted: 1, since: 1, room: moon.window && getWorldState().flags.power ? 0.2 : 1 });
  const { geometry, materials } = useMemo(() => ({
    geometry: new PlaneGeometry(2, 2),
    materials: lightPasses({ uSolid: { value: moon.deck ? solidTexture(moon.deck.image) : null }, uDeck: { value: new Vector2(...(moon.deck?.rows ?? [0, 0])) }, uPosts: { value: Array.from({ length: 4 }, (_, i) => new Vector2(...(moon.deck?.posts.columns[i] ?? [0, 0]))) }, uFoot: { value: moon.deck?.posts.foot ?? 0 }, uRoom: { value: new Vector2(...size) }, uSize: { value: new Vector2(1, 1) }, uCorner: { value: new Vector2() }, uOpen: { value: !moon.window }, uWindow: { value: new Vector2(...(moon.window ?? moon.moon).at) }, uFloor: { value: new Vector2(...moon.floor) }, uHole: { value: (moon.window ?? moon.moon).radius + 0.5 }, uLight: { value: 0 }, uTime: { value: 0 } }, FRAGMENT),
  }), [moon, size]);
  useEffect(() => { let here = true; void Promise.all(moon.clouds.map(({ image }) => solidOf(image))).then((all) => { if (here) sheets.current = all; }).catch(() => undefined); return () => { here = false; geometry.dispose(); (materials[0].uniforms.uSolid!.value as Texture | null)?.dispose(); materials.forEach((m) => m.dispose()); }; }, [geometry, materials, moon]);
  useFrame(({ gl }, delta) => {
    const now = state.current, { uniforms } = mesh.current!.material as ShaderMaterial; now.since += delta;
    // Half a moon behind a cloud is already a dark room: what is left is the glow around it.
    if (sheets.current && now.since > 1 / LOOKS) { now.since = 0; now.wanted = Math.max(0.12, 1 - covered(moon, sheets.current) * 1.7); }
    now.light += (now.wanted - now.light) * Math.min(1, delta * 0.55);
    // A bulb drowns the moon, and not all at once either.
    now.room += ((moon.window && getWorldState().flags.power ? 0.2 : 1) - now.room) * Math.min(1, delta * 2.5);
    gl.getDrawingBufferSize(uniforms.uSize!.value); uniforms.uCorner!.value.set(...corner()); uniforms.uTime!.value = Math.floor(getLivingTime() / 1000 * 8) / 8;
    // The moon out there is far away: it hardly moves with the camera.
    if (!moon.window) { const [right, up] = getCameraFollowOffset(), { kit } = roomNow(); (uniforms.uWindow!.value as Vector2).set(moon.moon.at[0] - Math.round(moon.moon.depth * right / kit.UNIT), moon.moon.at[1] + Math.round(moon.moon.depth * up / kit.UNIT)); }
    // Lightning comes in by the same window, clouds or not.
    const strike = moon.window ? lightningGlow(getLivingTime(), BOLTS.intervalSec, BOLTS.seed, 0.3, 1.1) * STRIKE : 0;
    uniforms.uLight!.value = Math.max(now.light * now.room * (moon.shine ?? 1), strike);
    const level = Math.round(now.light * 3); if (getWorldState().flags.moon !== level) getWorldState().setFlag("moon", level);
  });
  return <>{materials.map((material, i) => <mesh key={i} ref={i ? undefined : mesh} geometry={geometry} material={material} renderOrder={ORDER + i * 0.01} frustumCulled={false} raycast={() => null} />)}</>;
}
