"use client";
// The light of the lighthouse as it turns: two beams from the lens, and the glare when one of them points at whoever is looking. The canvas has the pixels of the game, so
// whatever is drawn in it comes out in pixels too.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, MeshBasicMaterial, type Mesh } from "three";
import { getPauseState, useSceneStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import { FRAME, kit, LANTERN_ROOM, LENS } from "../../../demo-content/last-light";

/** Seconds per turn, how far it reaches and how wide it opens, in pixels. */
const TURN = 9, REACH = 300, OPENS = 30, NARROW = 7;
/** Behind the robot and over the sea. */
const Z = kit.floorZ(140), ORDER = 900, RINGS = [20, 42, 72];
const place = (x: number, y: number) => kit.projection.pixelToWorld([x, y], Z);

export function Beam({ still }: { /** For whoever prefers less movement, it does not turn. */ still: boolean }) {
  const seen = useSceneStore((s) => s.sceneId === LANTERN_ROOM), lit = useWorldStateStore((s) => Boolean(s.flags.lens));
  return seen && lit ? <Light still={still} /> : null;
}

function Light({ still }: { still: boolean }) {
  const beams = useRef<Mesh>(null), glare = useRef<Mesh>(null), time = useRef(TURN * .1);
  const made = useMemo(() => {
    // Two beams, each one with a bright heart and a faint edge: four triangles.
    const beam = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(4 * 4 * 3), 3)); beam.setIndex([0, 4, 8, 12].flatMap((from) => [0, 1, 2, 0, 2, 3].map((n) => n + from)));
    const colours = new Float32Array(4 * 4 * 3); for (let quad = 0; quad < 4; quad++) { const near = quad % 2 ? .34 : .16; for (const [corner, force] of [near, near, 0, 0].entries()) colours.set([force, force * .88, force * .6], (quad * 4 + corner) * 3); } beam.setAttribute("color", new BufferAttribute(colours, 3));
    const points: number[] = [], shades: number[] = [], sides = 28;
    for (const [ring, radius] of RINGS.entries()) for (let i = 0; i < sides; i++) { const corner = (n: number) => { const a = n / sides * Math.PI * 2; return place(LENS[0] + Math.cos(a) * radius, LENS[1] + Math.sin(a) * radius); }; points.push(...place(...LENS), ...corner(i), ...corner(i + 1)); for (let k = 0; k < 3; k++) { const force = .2 - ring * .055; shades.push(force, force * .88, force * .6); } }
    const disc = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(points), 3)).setAttribute("color", new BufferAttribute(new Float32Array(shades), 3));
    const material = () => new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false, side: DoubleSide, toneMapped: false });
    return { beam, disc, beamMaterial: material(), glareMaterial: material() };
  }, []);
  useEffect(() => () => { made.beam.dispose(); made.disc.dispose(); made.beamMaterial.dispose(); made.glareMaterial.dispose(); }, [made]);

  useFrame((_, delta) => {
    if (!still && !getPauseState().paused) time.current += Math.min(delta, .1);
    const angle = time.current / TURN * Math.PI * 2, across = Math.cos(angle), towards = Math.abs(Math.sin(angle)), positions = beams.current!.geometry.getAttribute("position") as BufferAttribute;
    // Seen from the side it is long and thin; as it comes round, short and wide.
    [-1, 1].forEach((side, i) => [1, .45].forEach((width, k) => {
      const reach = across * side * REACH, open = (NARROW + OPENS * (1 - towards * .6)) * width, near = NARROW * width, corners = [place(LENS[0], LENS[1] - near), place(LENS[0], LENS[1] + near), place(LENS[0] + reach, LENS[1] + open), place(LENS[0] + reach, LENS[1] - open)];
      corners.forEach((point, n) => positions.setXYZ((i * 2 + k) * 4 + n, ...point));
    }));
    positions.needsUpdate = true;
    (glare.current!.material as MeshBasicMaterial).opacity = still ? .5 : .45 + Math.max(0, towards - .7) * 1.2;
  });
  return (
    <>
      <mesh ref={beams} geometry={made.beam} material={made.beamMaterial} renderOrder={ORDER} frustumCulled={false} raycast={() => null} />
      <mesh ref={glare} geometry={made.disc} material={made.glareMaterial} renderOrder={ORDER + 1} frustumCulled={false} raycast={() => null} />
    </>
  );
}

/** The frame, for whoever has to place something over it. */
export const [COLUMNS, ROWS] = FRAME;
