import { describe, expect, it } from "vitest";
import { createWalkIntoTracker, findWalkedInto, stepInsideWalkable } from "../advanced";
import { type GameSceneHotspot, type GameVec2, type GameVec3, type WalkIntoArea } from "../index";

const outline: GameVec2[] = [[-5, -5], [5, -5], [5, 5], [-5, 5]];
const area: WalkIntoArea = { minX: -5, maxX: 5, minZ: -5, maxZ: 5, walkable: { outline } };
const door = (id: string, approach: GameVec3, extra: Partial<GameSceneHotspot> = {}): GameSceneHotspot => ({
  id, label: id, position: [approach[0], 3, approach[2] - 2], halfSize: [1, 2, 0.5], approach, walkInto: true, ...extra,
});
const north = door("north", [0, 0, -4.8]);
const east = door("east", [4.8, 0, 0]);
type Direction = { x: number; z: number };
const UP: Direction = { x: 0, z: -1 };
const DOWN: Direction = { x: 0, z: 1 };
const RIGHT: Direction = { x: 1, z: 0 };

describe("findWalkedInto", () => {
  const find = (position: GameVec3, direction: Direction, hotspots = [north, east]) =>
    findWalkedInto(hotspots, position, direction, area)?.id ?? null;

  it("cruza al empujar hacia fuera del suelo en el umbral", () => {
    expect(find([0.5, 0, -4.6], UP)).toBe("north");
    expect(find([4.35, 0, 1], RIGHT)).toBe("east");
  });

  it("no cruza al pasar por delante, al alejarse ni lejos de la puerta", () => {
    expect(find([0, 0, -4.6], RIGHT)).toBeNull();
    expect(find([0, 0, -4.6], DOWN)).toBeNull();
    expect(find([3.5, 0, -4.6], UP)).toBeNull();
  });

  it("cruza aunque ya haya rebasado la puerta: se sale hacia su sitio de uso", () => {
    const passed = door("passed", [4.8, 0, 0], { position: [3, 3, 0] });
    expect(find([4.35, 0, 0], RIGHT, [passed])).toBe("passed");
    expect(find([4.35, 0, 0], { x: -1, z: 0 }, [passed])).toBeNull();
  });

  it("vale el pie de la puerta aunque se use desde detrás del marco", () => {
    const deep = door("deep", [-9, 0, 0], { position: [-5.5, 3, 0], halfSize: [0.5, 2, 0.5] });
    expect(find([-4.4, 0, 3], { x: -1, z: 0 }, [deep])).toBe("deep");
  });

  it("sin zona transitable, el borde es el del suelo", () => {
    expect(findWalkedInto([north], [0, 0, -4.6], UP, { ...area, walkable: undefined })?.id).toBe("north");
  });

  it("respeta umbral, alcance y dirección propios", () => {
    const inner = door("inner", [0, 0, 0], { walkInto: { at: [1, 0, 1], reach: [0.5, 0.5], facing: "north" } });
    expect(find([1.2, 0, 1.2], UP, [inner])).toBe("inner");
    expect(find([1.2, 0, 1.2], DOWN, [inner])).toBeNull();
    expect(find([0, 0, 0], UP, [inner])).toBeNull();
  });

  it("con el umbral fuera del suelo cuenta el borde", () => {
    expect(find([4.35, 0, 0], RIGHT, [door("outside", [9, 0, 0])])).toBe("outside");
  });

  it("ignora los hotspots sin walkInto", () => {
    expect(find([0, 0, -4.6], UP, [{ ...north, walkInto: false }])).toBeNull();
  });
});

describe("createWalkIntoTracker", () => {
  const setup = () => {
    const tracker = createWalkIntoTracker();
    let now = 0;
    return (sceneId: string, position: GameVec3, direction: Direction | null, ms = 16) =>
      tracker.update({ sceneId, now: (now += ms), position, direction, hotspots: [north, east], area })?.id ?? null;
  };
  const AT_DOOR: GameVec3 = [0, 0, -4.6];

  it("cruza una vez por empujón y otra al soltar y volver a empujar", () => {
    const step = setup();
    expect(step("a", AT_DOOR, UP)).toBe("north");
    expect(step("a", AT_DOOR, UP)).toBeNull();
    step("a", AT_DOOR, null);
    step("a", AT_DOOR, null, 300);
    expect(step("a", AT_DOOR, UP)).toBe("north");
  });

  it("al llegar a una sala con la tecla pulsada no vuelve por la puerta", () => {
    const step = setup();
    step("a", [0, 0, 0], UP);
    expect(step("b", AT_DOOR, UP)).toBeNull();
    step("b", AT_DOOR, null); // el cambio de sala olvida las teclas un instante
    expect(step("b", AT_DOOR, UP)).toBeNull();
    step("b", [0, 0, 0], DOWN);
    expect(step("b", AT_DOOR, UP)).toBe("north");
  });
});

describe("stepInsideWalkable", () => {
  const step = (position: GameVec2, move: GameVec2, clearance?: GameVec2, shape = outline) =>
    stepInsideWalkable(position, move, { outline: shape, ...(clearance ? { clearance } : {}) });

  it("deja andar dentro y frena en los cuatro bordes", () => {
    expect(step([0, 0], [0.1, 0.1])).toEqual([0.1, 0.1]);
    expect(step([4.3, 0], [0.1, 0])).toEqual([0, 0]);
    expect(step([-4.3, 0], [-0.1, 0])).toEqual([0, 0]);
    expect(step([0, -4.7], [0, -0.1])).toEqual([0, 0]);
    expect(step([0, 4.7], [0, 0.1])).toEqual([0, 0]);
  });

  it("se desliza por un borde recto y por uno en diagonal", () => {
    expect(step([4.3, 0], [0.1, 0.1])).toEqual([0, 0.1]);
    const slope: GameVec2[] = [[-5, -5], [5, 5], [-5, 5]];
    const [x, z] = step([-0.05, 0], [0.1, 0], [0, 0], slope);
    expect(x).toBeGreaterThan(0);
    expect(z).toBeGreaterThan(0);
  });

  it("dobla una esquina que le corta el paso por poco, no una lejana", () => {
    const corner: GameVec2[] = [[-5, -5], [0, -5], [0, 0], [5, 0], [5, 5], [-5, 5]];
    expect(step([-0.1, -0.5], [0.1, 0], [0, 0], corner)).toEqual([0, 0.1]);
    expect(step([-0.1, -4.9], [0.1, 0], [0, 0], corner)).toEqual([0, 0]);
  });

  it("con el joystick torcido hacia la pared baja el escalón y sigue, sin quedarse clavado", () => {
    const stairs: GameVec2[] = [[-5, 3], [0, 3], [0, 0], [5, 0], [5, 8], [-5, 8]];
    let at: GameVec2 = [2, 0.05];
    for (let i = 0; i < 120; i++) { const [x, z] = step(at, [-0.1, -0.15], [0, 0], stairs); at = [at[0] + x, at[1] + z]; }
    expect(at[0]).toBeLessThan(-3);
  });

  it("fuera del suelo deja volver, no alejarse", () => {
    expect(step([7, 0], [-0.1, 0])).toEqual([-0.1, 0]);
    expect(step([7, 0], [0.1, 0])).toEqual([0, 0]);
  });

  it("con menos separación se entra por un paso estrecho", () => {
    const neck: GameVec2[] = [[-5, 0], [-0.4, 0], [-0.4, -3], [0.4, -3], [0.4, 0], [5, 0], [5, 5], [-5, 5]];
    expect(step([0, 0.3], [0, -0.1], undefined, neck)).toEqual([0, 0]);
    expect(step([0, 0.3], [0, -0.1], [0.1, 0.1], neck)).toEqual([0, -0.1]);
  });
});
