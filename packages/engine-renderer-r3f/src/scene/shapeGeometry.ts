import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute } from "three";
import type { GameVec3, SceneShape } from "@pointclick-engine/engine-core";

/** How high a step is, more or less. */
const STEP = 0.2;
type Point = readonly [number, number, number];

/** Something that is the same all along its width: the outline of its side, from the front of its foot, and the faces between each two points. */
function along(side: readonly (readonly [y: number, z: number])[], width: number): BufferGeometry {
  const out: number[] = [], x = width / 2, face = (...points: Point[]) => { for (let i = 1; i < points.length - 1; i++) out.push(...points[0]!, ...points[i]!, ...points[i + 1]!); };
  side.forEach(([y, z], i) => { const [ny, nz] = side[(i + 1) % side.length]!; face([-x, y, z], [x, y, z], [x, ny, nz], [-x, ny, nz]); });
  // Each side, in upright slices: the outline of some stairs has dents.
  const top = side.slice(0, -1);
  for (let i = 0; i < top.length - 1; i++) { const [y0, z0] = top[i]!, [y1, z1] = top[i + 1]!; if (z0 === z1) continue; face([x, 0, z0], [x, 0, z1], [x, y1, z1], [x, y0, z0]); face([-x, 0, z1], [-x, 0, z0], [-x, y0, z0], [-x, y1, z1]); }
  const geometry = new BufferGeometry(); geometry.setAttribute("position", new Float32BufferAttribute(out, 3)); geometry.computeVertexNormals(); return geometry;
}

/** A plain volume, with its origin in the middle of its foot. Ramps and stairs rise towards -z. */
export function shapeGeometry(shape: SceneShape, [width, height, depth]: GameVec3): BufferGeometry {
  const back = -depth / 2, front = depth / 2;
  switch (shape) {
    case "cylinder": return new CylinderGeometry(0.5, 0.5, height, 24).scale(width, 1, depth).translate(0, height / 2, 0);
    case "ramp": return along([[0, front], [height, back], [0, back]], width);
    case "stairs": {
      const steps = Math.max(2, Math.round(height / STEP)), side = Array.from({ length: steps }, (_, i) => [i, i + 1].map((n) => [(n * height) / steps, front - (i * depth) / steps] as const)).flat();
      return along([...side, [height, back], [0, back]], width);
    }
    default: return new BoxGeometry(width, height, depth).translate(0, height / 2, 0);
  }
}
