import type {
  GameSceneGround,
  GameSceneInteraction,
  GameSceneWall,
  GameSceneWalkable,
  GameSceneWallOpening,
} from "../../types";
import { clampToWalkable, distanceToWalkableEdge, isInsideWalkable } from "../walkable";

export type MovementPoint = {
  x: number;
  z: number;
};

type MovementBounds = Pick<
  GameSceneGround,
  "minX" | "maxX" | "minZ" | "maxZ"
> & {
  /** Zona transitable (20.12): fuera de ella, o a menos de `walkablePadding` del borde, bloquea. */
  walkable?: GameSceneWalkable;
  walkablePadding?: number;
  /** Al recortar esquinas, lo que se puede pisar fuera de `walkable`: los bordes trazados con una rejilla van a escalones. */
  slack?: number;
  riseAt?: (x: number, z: number) => number;
};

/** A 2D opening hole within an obstacle (wall-local space). */
type ObstacleOpening = {
  /** Center of opening in wall local X axis. */
  centerX: number;
  /** Center of opening in wall local Z axis. */
  centerZ: number;
  halfX: number;
  halfZ: number;
};

type MovementObstacle = {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  rotationY: number;
  /**
   * Clearance distance added to halfX/halfZ when checking if a point is
   * blocked. Embedded per-obstacle so walls and interaction objects can use
   * different values without threading a separate parameter through every
   * helper function.
   */
  padding: number;
  openings?: ObstacleOpening[];
};

type FindPathOptions = {
  start: MovementPoint;
  goal: MovementPoint;
  bounds: MovementBounds;
  walls: GameSceneWall[];
  interactions: GameSceneInteraction[];
  cellSize?: number;
  obstaclePadding?: number;
  /**
   * Clearance added around collision interaction objects (pedestals, props).
   * These are typically small standalone cubes that need less clearance than
   * long thin walls. Defaults to 0.3 — just over the player's half-width (0.275)
   * so the character still fits past them without wasting navigable space.
   */
  interactionPadding?: number;
  segmentSampleStep?: number;
  maxIterations?: number;
  /**
   * When the goal is unreachable, return a partial route to the open cell
   * closest to the goal instead of `null`. Default true — this keeps the
   * character moving toward the destination instead of freezing in place.
   */
  allowPartialPath?: boolean;
  /**
   * Zona transitable poligonal de la escena (`ground.walkable`, 20.12). El destino se lleva a
   * su punto más cercano y la ruta no se acerca a sus bordes menos de `walkablePadding`.
   */
  walkable?: GameSceneWalkable;
  /**
   * Holgura respecto a los bordes de `walkable`. Por defecto 0.7: la media anchura del colisionador del jugador (0.55)
   * más la del borde (0.1), con margen. Si el suelo trae su `clearance`, la menor de sus dos medidas: ya está trazado para
   * los pies y suele tener pasos estrechos.
   */
  walkablePadding?: number;
  /**
   * Cuánto cuesta un paso en z frente a uno en x. Con la cámara inclinada, z se ve mucho más corta: contando metros, la
   * ruta da rodeos de lado para ahorrarse profundidad. Por defecto 1, o 0.3 si el suelo trae su `clearance`.
   */
  depthWeight?: number;
  /** Media anchura del jugador al recortar esquinas. Por defecto 0.28; casi nada si el suelo trae su `clearance`. */
  halfWidth?: number;
  /** Altura del suelo en un punto: entre dos puntos seguidos con más desnivel que un escalón (`MAX_STEP`) no se pasa. */
  riseAt?: (x: number, z: number) => number;
};

// Finer than the historical 0.9 so narrow passages between walls are
// represented by at least one open cell and A* can route through them.
const DEFAULT_CELL_SIZE = 0.5;
/** Lo mismo que `MAX_FLOOR_STEP`. */
const MAX_STEP = 0.6;
/** Medio escalón de la rejilla de suelo más gruesa que se usa. */
const STEP_SLACK = 0.35;
/** Con el suelo trazado para los pies: cabe una celda en sus pasos más estrechos. */
const FINE_CELL_SIZE = 0.3;
// Wall clearance: thin walls (halfZ≈0.25) need 0.6 so grid cells near the
// wall face are marked blocked and the player never clips through diagonals.
const DEFAULT_OBSTACLE_PADDING = 0.6;
// Interaction object clearance: small cubes (halfX/Z≈0.95) don't need the
// same clearance as walls. 0.3 keeps the player just clear of the surface
// while leaving narrow corridors navigable.
const DEFAULT_INTERACTION_PADDING = 0.3;
/** Un destino a menos de esto de un obstáculo está dentro de él. */
const TOUCH_PADDING = 0.15;
const DEFAULT_SEGMENT_SAMPLE_STEP = 0.25;
const DEFAULT_WALKABLE_PADDING = 0.7;
// Half-width of the player collider used when vetting line-of-sight shortcuts
// during path smoothing. Checking offset paths prevents the smoother from
// creating segments that clip obstacle corners even though the centre line is
// technically clear. Must be >= the physics collider halfX (0.55) minus the
// obstacle padding (0.6) so the net clearance from obstacle surface is > 0.
const PLAYER_PATH_HALF_WIDTH = 0.28;
const NEIGHBOR_OFFSETS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const;

/** Última rejilla de cada suelo sin obstáculos. */
const grids = new WeakMap<GameSceneWalkable, { key: string; cells: Uint8Array }>();

export function findPath({
  start,
  goal: requestedGoal,
  bounds: rectBounds,
  walls,
  interactions,
  walkable,
  cellSize = walkable?.clearance ? FINE_CELL_SIZE : DEFAULT_CELL_SIZE,
  obstaclePadding = DEFAULT_OBSTACLE_PADDING,
  interactionPadding = DEFAULT_INTERACTION_PADDING,
  segmentSampleStep = DEFAULT_SEGMENT_SAMPLE_STEP,
  maxIterations,
  allowPartialPath = true,
  walkablePadding = walkable?.clearance ? Math.min(...walkable.clearance) : DEFAULT_WALKABLE_PADDING,
  depthWeight = walkable?.clearance ? 0.3 : 1,
  halfWidth = walkable?.clearance ? 0.02 : PLAYER_PATH_HALF_WIDTH,
  riseAt,
}: FindPathOptions): MovementPoint[] | null {
  const bounds: MovementBounds = { ...rectBounds, ...(walkable ? { walkable, walkablePadding } : {}), ...(riseAt ? { riseAt } : {}) };
  // Un clic fuera de la zona (sobre una pared pintada) lleva al pie de esa pared.
  const goal = walkable ? toPoint(clampToWalkable([requestedGoal.x, requestedGoal.z], walkable, walkablePadding)) : requestedGoal;

  const obstacles: MovementObstacle[] = [
    ...walls.map((wall) =>
      toObstacle(
        wall.position[0],
        wall.position[2],
        wall.halfSize[0],
        wall.halfSize[2],
        wall.rotationY,
        obstaclePadding,
        wall.openings,
      ),
    ),
    ...interactions
      .filter((interaction) => interaction.hasCollision)
      .map((interaction) =>
        toObstacle(
          interaction.position[0],
          interaction.position[2],
          interaction.halfSize[0],
          interaction.halfSize[2],
          interaction.rotationY ?? 0,
          interactionPadding,
        ),
      ),
  ];

  const step = (dx: number, dz: number) => Math.hypot(dx, dz * depthWeight);
  const heuristic = (a: MovementPoint, b: MovementPoint) => step(a.x - b.x, a.z - b.z);

  if (isThickSegmentClear(start, goal, bounds, obstacles, segmentSampleStep, halfWidth)) {
    return [goal];
  }

  const width = Math.max(
    1,
    Math.floor((bounds.maxX - bounds.minX) / cellSize) + 1,
  );
  const height = Math.max(
    1,
    Math.floor((bounds.maxZ - bounds.minZ) / cellSize) + 1,
  );
  const cellCount = width * height;

  // Generous default: each cell is expanded at most once, so the whole grid
  // can be explored. Callers can still cap it explicitly.
  const iterationCap = maxIterations ?? cellCount * 4;

  const fillBlocked = () => {
    const cells = new Uint8Array(cellCount);
    for (let gridZ = 0; gridZ < height; gridZ += 1) {
      for (let gridX = 0; gridX < width; gridX += 1) {
        if (isPointBlocked(gridToPoint(gridX, gridZ, bounds, cellSize), bounds, obstacles)) cells[gridIndex(gridX, gridZ, width)] = 1;
      }
    }
    return cells;
  };
  // Sin obstáculos, la rejilla solo depende del suelo: vale para todas las rutas de la sala.
  const gridKey = [bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ, cellSize, walkablePadding].join();
  const saved = walkable && obstacles.length === 0 ? grids.get(walkable) : undefined;
  const blocked = saved?.key === gridKey ? saved.cells : fillBlocked();
  if (walkable && obstacles.length === 0 && saved?.key !== gridKey) grids.set(walkable, { key: gridKey, cells: blocked });

  const startCell = findNearestOpenCell(
    pointToGrid(start, bounds, cellSize),
    width,
    height,
    blocked,
  );
  const goalCell = findNearestOpenCell(
    pointToGrid(goal, bounds, cellSize),
    width,
    height,
    blocked,
  );

  if (!startCell || !goalCell) {
    return null;
  }

  const startIndex = gridIndex(startCell.x, startCell.z, width);
  const goalIndex = gridIndex(goalCell.x, goalCell.z, width);

  if (startIndex === goalIndex) {
    // Start and goal collapse to the same cell but the direct segment was
    // blocked (thin obstacle between them) — just steer toward the goal.
    return [goal];
  }

  const rises = riseAt ? new Float64Array(cellCount).fill(NaN) : null;
  const riseOf = (index: number) => {
    if (Number.isNaN(rises![index]!)) { const cell = indexToGrid(index, width), p = gridToPoint(cell.x, cell.z, bounds, cellSize); rises![index] = riseAt!(p.x, p.z); }
    return rises![index]!;
  };

  const gScore = new Float64Array(cellCount).fill(Number.POSITIVE_INFINITY);
  const cameFrom = new Int32Array(cellCount).fill(-1);
  const closed = new Uint8Array(cellCount);
  const open = new MinHeap();

  gScore[startIndex] = 0;
  open.push(startIndex, heuristic(startCell, goalCell));

  // Track the open cell closest to the goal so we can return a partial route
  // when the goal sits in a different connected region.
  let bestIndex = startIndex;
  let bestHeuristic = heuristic(startCell, goalCell);

  let iterations = 0;
  while (open.size > 0 && iterations < iterationCap) {
    iterations += 1;
    const currentIndex = open.pop();
    if (currentIndex < 0 || closed[currentIndex]) {
      continue;
    }
    closed[currentIndex] = 1;

    if (currentIndex === goalIndex) {
      return buildRoute(
        cameFrom,
        currentIndex,
        width,
        bounds,
        cellSize,
        start,
        goal,
        obstacles,
        segmentSampleStep,
        halfWidth,
      );
    }

    const currentCell = indexToGrid(currentIndex, width);
    const currentHeuristic = heuristic(currentCell, goalCell);
    if (currentHeuristic < bestHeuristic) {
      bestHeuristic = currentHeuristic;
      bestIndex = currentIndex;
    }

    for (const [offsetX, offsetZ] of NEIGHBOR_OFFSETS) {
      const nextX = currentCell.x + offsetX;
      const nextZ = currentCell.z + offsetZ;
      if (nextX < 0 || nextX >= width || nextZ < 0 || nextZ >= height) {
        continue;
      }

      const neighborIndex = gridIndex(nextX, nextZ, width);
      if (blocked[neighborIndex] || closed[neighborIndex]) {
        continue;
      }

      // Disallow cutting diagonally past a corner: both orthogonal cells must
      // be open, otherwise the path would clip the obstacle.
      if (offsetX !== 0 && offsetZ !== 0) {
        const horizontalIndex = gridIndex(
          currentCell.x + offsetX,
          currentCell.z,
          width,
        );
        const verticalIndex = gridIndex(
          currentCell.x,
          currentCell.z + offsetZ,
          width,
        );
        if (blocked[horizontalIndex] || blocked[verticalIndex]) {
          continue;
        }
      }

      if (rises && Math.abs(riseOf(neighborIndex) - riseOf(currentIndex)) > MAX_STEP) continue;

      const tentativeGScore =
        gScore[currentIndex] + step(offsetX, offsetZ);
      if (tentativeGScore >= gScore[neighborIndex]) {
        continue;
      }

      cameFrom[neighborIndex] = currentIndex;
      gScore[neighborIndex] = tentativeGScore;
      open.push(
        neighborIndex,
        tentativeGScore + heuristic({ x: nextX, z: nextZ }, goalCell),
      );
    }
  }

  // Goal unreachable. Return a partial route toward the closest reachable cell
  // so the character still advances (and a follow-up click can continue).
  if (allowPartialPath && bestIndex !== startIndex) {
    return buildRoute(
      cameFrom,
      bestIndex,
      width,
      bounds,
      cellSize,
      start,
      // The partial route ends at the reachable cell, not the real goal.
      gridToPoint(
        indexToGrid(bestIndex, width).x,
        indexToGrid(bestIndex, width).z,
        bounds,
        cellSize,
      ),
      obstacles,
      segmentSampleStep,
      halfWidth,
    );
  }

  return null;
}

/**
 * Reconstructs the grid path to `endIndex`, swaps the snapped endpoints for the
 * real world start/goal, and smooths the result via line-of-sight checks.
 */
function buildRoute(
  cameFrom: Int32Array,
  endIndex: number,
  width: number,
  bounds: MovementBounds,
  cellSize: number,
  start: MovementPoint,
  goal: MovementPoint,
  obstacles: MovementObstacle[],
  segmentSampleStep: number,
  halfWidth: number,
): MovementPoint[] {
  const gridPath = reconstructPath(cameFrom, endIndex, width);
  // Un clic sobre algo macizo lleva a su pie: con el punto pulsado al final, se quedaría empujándolo.
  const solid = gridPath.length > 0 && obstacles.some((obstacle) => isPointInsideObstacle(goal, { ...obstacle, padding: Math.min(obstacle.padding, TOUCH_PADDING) }));
  const rawPoints = [
    start,
    ...gridPath.map((cell) => gridToPoint(cell.x, cell.z, bounds, cellSize)),
    ...(solid ? [] : [goal]),
  ];
  return smoothPath(rawPoints, bounds.walkable?.clearance ? { ...bounds, slack: STEP_SLACK } : bounds, obstacles, segmentSampleStep, halfWidth);
}

/**
 * Array-backed binary min-heap keyed by an external priority. Uses lazy
 * deletion: a node may be pushed multiple times with improving priorities,
 * and stale pops are skipped by the caller via a `closed` check.
 */
class MinHeap {
  private indices: number[] = [];
  private priorities: number[] = [];

  get size(): number {
    return this.indices.length;
  }

  push(index: number, priority: number): void {
    this.indices.push(index);
    this.priorities.push(priority);
    this.siftUp(this.indices.length - 1);
  }

  pop(): number {
    const n = this.indices.length;
    if (n === 0) return -1;
    const topIndex = this.indices[0];
    const lastIndex = this.indices.pop()!;
    const lastPriority = this.priorities.pop()!;
    if (n > 1) {
      this.indices[0] = lastIndex;
      this.priorities[0] = lastPriority;
      this.siftDown(0);
    }
    return topIndex;
  }

  private siftUp(i: number): void {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.priorities[parent] <= this.priorities[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  private siftDown(i: number): void {
    const n = this.indices.length;
    for (;;) {
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      let smallest = i;
      if (left < n && this.priorities[left] < this.priorities[smallest]) {
        smallest = left;
      }
      if (right < n && this.priorities[right] < this.priorities[smallest]) {
        smallest = right;
      }
      if (smallest === i) break;
      this.swap(i, smallest);
      i = smallest;
    }
  }

  private swap(a: number, b: number): void {
    const ti = this.indices[a];
    this.indices[a] = this.indices[b];
    this.indices[b] = ti;
    const tp = this.priorities[a];
    this.priorities[a] = this.priorities[b];
    this.priorities[b] = tp;
  }
}

function toObstacle(
  x: number,
  z: number,
  halfX: number,
  halfZ: number,
  rotationY: number | undefined,
  padding: number,
  openings?: GameSceneWallOpening[],
): MovementObstacle {
  return {
    x,
    z,
    halfX,
    halfZ,
    rotationY: rotationY ?? 0,
    padding,
    openings: openings?.map((o) => ({
      centerX: o.position[0],
      centerZ: o.position[2],
      halfX: o.halfSize[0],
      halfZ: o.halfSize[2],
    })),
  };
}

function pointToGrid(
  point: MovementPoint,
  bounds: MovementBounds,
  cellSize: number,
) {
  return {
    x: Math.round((point.x - bounds.minX) / cellSize),
    z: Math.round((point.z - bounds.minZ) / cellSize),
  };
}

function gridToPoint(
  gridX: number,
  gridZ: number,
  bounds: MovementBounds,
  cellSize: number,
): MovementPoint {
  return {
    x: bounds.minX + gridX * cellSize,
    z: bounds.minZ + gridZ * cellSize,
  };
}

function gridIndex(gridX: number, gridZ: number, width: number) {
  return gridZ * width + gridX;
}

function indexToGrid(index: number, width: number) {
  return {
    x: index % width,
    z: Math.floor(index / width),
  };
}

function reconstructPath(
  cameFrom: Int32Array,
  currentIndex: number,
  width: number,
) {
  const path = [indexToGrid(currentIndex, width)];
  let cursor = currentIndex;

  while (cameFrom[cursor] >= 0) {
    cursor = cameFrom[cursor];
    path.push(indexToGrid(cursor, width));
  }

  path.reverse();
  return path.slice(1, -1);
}

function smoothPath(
  points: MovementPoint[],
  bounds: MovementBounds,
  obstacles: MovementObstacle[],
  segmentSampleStep: number,
  halfWidth: number,
) {
  if (points.length <= 2) {
    return [points[points.length - 1]];
  }

  const result: MovementPoint[] = [];
  let anchorIndex = 0;

  while (anchorIndex < points.length - 1) {
    let nextIndex = points.length - 1;
    while (nextIndex > anchorIndex + 1) {
      if (
        isThickSegmentClear(
          points[anchorIndex]!,
          points[nextIndex]!,
          bounds,
          obstacles,
          segmentSampleStep,
          halfWidth,
        )
      ) {
        break;
      }
      nextIndex -= 1;
    }

    result.push(points[nextIndex]!);
    anchorIndex = nextIndex;
  }

  return result;
}

function findNearestOpenCell(
  cell: { x: number; z: number },
  width: number,
  height: number,
  blocked: Uint8Array,
) {
  const clampedX = clamp(cell.x, 0, width - 1);
  const clampedZ = clamp(cell.z, 0, height - 1);
  const startIndex = gridIndex(clampedX, clampedZ, width);
  if (!blocked[startIndex]) {
    return { x: clampedX, z: clampedZ };
  }

  const maxRadius = Math.max(width, height);
  for (let radius = 1; radius < maxRadius; radius += 1) {
    for (let offsetZ = -radius; offsetZ <= radius; offsetZ += 1) {
      for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
        if (Math.max(Math.abs(offsetX), Math.abs(offsetZ)) !== radius) {
          continue;
        }

        const nextX = clampedX + offsetX;
        const nextZ = clampedZ + offsetZ;
        if (nextX < 0 || nextX >= width || nextZ < 0 || nextZ >= height) {
          continue;
        }

        if (!blocked[gridIndex(nextX, nextZ, width)]) {
          return { x: nextX, z: nextZ };
        }
      }
    }
  }

  return null;
}

/**
 * Like isSegmentClear but also checks two paths offset perpendicular to the
 * movement direction by `halfWidth`. This prevents path smoothing
 * from creating shortcuts that clip obstacle corners: even if the centre line
 * is clear, a shortcut is only allowed when the full swept width of the player
 * would fit without touching a padded obstacle boundary.
 */
function isThickSegmentClear(
  start: MovementPoint,
  goal: MovementPoint,
  bounds: MovementBounds,
  obstacles: MovementObstacle[],
  segmentSampleStep: number,
  halfWidth: number,
): boolean {
  if (!isSegmentClear(start, goal, bounds, obstacles, segmentSampleStep)) {
    return false;
  }
  const dx = goal.x - start.x;
  const dz = goal.z - start.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.001) return true;
  if (halfWidth < 0.05) return true;
  const perpX = (-dz / len) * halfWidth;
  const perpZ = (dx / len) * halfWidth;
  return (
    isSegmentClear(
      { x: start.x + perpX, z: start.z + perpZ },
      { x: goal.x + perpX, z: goal.z + perpZ },
      bounds,
      obstacles,
      segmentSampleStep,
    ) &&
    isSegmentClear(
      { x: start.x - perpX, z: start.z - perpZ },
      { x: goal.x - perpX, z: goal.z - perpZ },
      bounds,
      obstacles,
      segmentSampleStep,
    )
  );
}

function isSegmentClear(
  start: MovementPoint,
  goal: MovementPoint,
  bounds: MovementBounds,
  obstacles: MovementObstacle[],
  segmentSampleStep: number,
) {
  const distance = Math.hypot(goal.x - start.x, goal.z - start.z);
  const samples = Math.max(1, Math.ceil(distance / segmentSampleStep));
  let rise = bounds.riseAt?.(start.x, start.z) ?? 0;

  for (let index = 0; index <= samples; index += 1) {
    const t = index / samples;
    const point = {
      x: lerp(start.x, goal.x, t),
      z: lerp(start.z, goal.z, t),
    };

    if (isPointBlocked(point, bounds, obstacles)) {
      return false;
    }
    if (bounds.riseAt) {
      const next = bounds.riseAt(point.x, point.z);
      if (Math.abs(next - rise) > MAX_STEP) return false;
      rise = next;
    }
  }

  return true;
}

function isPointBlocked(
  point: MovementPoint,
  bounds: MovementBounds,
  obstacles: MovementObstacle[],
) {
  if (
    point.x < bounds.minX ||
    point.x > bounds.maxX ||
    point.z < bounds.minZ ||
    point.z > bounds.maxZ
  ) {
    return true;
  }

  if (bounds.walkable) {
    const at: [number, number] = [point.x, point.z];
    // La distancia al borde es lo caro: solo si puede cambiar el resultado.
    if (isInsideWalkable(at, bounds.walkable)) {
      if (bounds.slack === undefined && bounds.walkablePadding && distanceToWalkableEdge(at, bounds.walkable) < bounds.walkablePadding * 0.99) return true;
    } else if (bounds.slack === undefined || distanceToWalkableEdge(at, bounds.walkable) > bounds.slack) return true;
  }

  return obstacles.some((obstacle) => isPointInsideObstacle(point, obstacle));
}

const toPoint = ([x, z]: [number, number]): MovementPoint => ({ x, z });

function isPointInsideObstacle(
  point: MovementPoint,
  obstacle: MovementObstacle,
) {
  const localX = point.x - obstacle.x;
  const localZ = point.z - obstacle.z;
  // Coordenadas locales con el giro de three (rotation.y): el eje x local apunta a
  // (cos r, -sin r) y el z local a (sin r, cos r), como en SceneWalls y en el editor de muros.
  const cos = Math.cos(obstacle.rotationY);
  const sin = Math.sin(obstacle.rotationY);
  const rotatedX = localX * cos - localZ * sin;
  const rotatedZ = localX * sin + localZ * cos;

  // Check if the point is inside the obstacle's solid area (with padding)
  const insideWall =
    Math.abs(rotatedX) <= obstacle.halfX + obstacle.padding &&
    Math.abs(rotatedZ) <= obstacle.halfZ + obstacle.padding;

  if (!insideWall) return false;

  // If the point is inside the wall, check if it is also inside an opening.
  // Openings are holes that allow traversal.
  // - halfX (horizontal width): subtract padding so the agent fits through
  //   with clearance (opening must be wide enough).
  // - halfZ (wall depth/thickness): do NOT subtract padding — this dimension
  //   spans the wall's thickness, not the passage width. The opening is always
  //   set to wall.halfZ + margin, so subtracting padding would make it
  //   negative for thin walls (halfZ ≈ 0.25–0.30).
  if (obstacle.openings && obstacle.openings.length > 0) {
    for (const opening of obstacle.openings) {
      const openHalfX = opening.halfX - obstacle.padding;
      if (
        openHalfX > 0 &&
        Math.abs(rotatedX - opening.centerX) <= openHalfX &&
        Math.abs(rotatedZ - opening.centerZ) <= opening.halfZ
      ) {
        // Point is inside an opening → not blocked
        return false;
      }
    }
  }

  return true;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function lerp(start: number, end: number, amount: number) {
  return start + (end - start) * amount;
}
