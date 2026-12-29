import { afterEach, describe, expect, test } from "vitest";
import {
  registerDictionary,
  translate,
  type ConditionContext,
  type GameSceneHotspot,
} from "@pointclick-engine/engine-core";
import { clearRegistry } from "@pointclick-engine/engine-core/advanced";
import {
  buildVerbLabels,
  clampMenuPosition,
  yieldsToEarlierHotspot,
  filterVisibleHotspots,
  planHotspotClick,
  pointInVolume,
  resolveDropOwner,
} from "../scene/hotspotLogic";
import { ENGINE_NO_ACTION_KEY, ENGINE_VERB_LABEL_KEYS, ensureEngineTexts } from "../i18n/engineTexts";

const ctx = (flags: ConditionContext["flags"] = {}): ConditionContext => ({
  flags,
  inventory: [],
  placedItems: [],
  sceneId: "s",
  visitedSceneIds: [],
});
const hotspot = (extra: Partial<GameSceneHotspot> = {}): GameSceneHotspot => ({
  id: "h",
  label: "hs.h",
  position: [0, 0, 0],
  halfSize: [1, 1, 1],
  ...extra,
});
const say = [{ do: [{ say: "x" }] }] as never;

describe("filterVisibleHotspots", () => {
  test("without visibleWhen always visible; with visibleWhen it filters by flag", () => {
    const hs = [hotspot({ id: "a" }), hotspot({ id: "b", visibleWhen: { flag: "on", equals: true } })];
    expect(filterVisibleHotspots(hs, ctx()).map((h) => h.id)).toEqual(["a"]);
    expect(filterVisibleHotspots(hs, ctx({ on: true })).map((h) => h.id)).toEqual(["a", "b"]);
    expect(filterVisibleHotspots(undefined, ctx())).toEqual([]);
  });
});

describe("planHotspotClick", () => {
  test("one verb: runs it directly", () => {
    expect(planHotspotClick(hotspot({ verbs: { look: say } }), ctx())).toEqual({ kind: "verb", verb: "look" });
  });
  test("several verbs: a menu in the order talk, use, look", () => {
    const plan = planHotspotClick(hotspot({ verbs: { look: say, talk: say, use: say } }), ctx());
    expect(plan).toEqual({ kind: "menu", verbs: ["talk", "use", "look"] });
  });
  test("without verbs that apply: asks for look (the core answers noAction)", () => {
    expect(planHotspotClick(hotspot(), ctx())).toEqual({ kind: "verb", verb: "look" });
  });
});

describe("target or hotspot, on dropping an item", () => {
  const target = { position: [0, 0, 0] as [number, number, number], halfSize: [1, 1, 1] as [number, number, number] };
  test("a point inside the target: the target wins", () => {
    expect(resolveDropOwner([0.5, 0, 0.5], [target])).toBe("target");
  });
  test("a point outside the targets: it is the hotspot's", () => {
    expect(resolveDropOwner([5, 0, 5], [target])).toBe("hotspot");
    expect(resolveDropOwner([0, 0, 0], [])).toBe("hotspot");
  });
  test("the box of the target is 1.1 x halfSize", () => {
    expect(pointInVolume([1.09, 0, 0], target)).toBe(true);
    expect(pointInVolume([1.11, 0, 0], target)).toBe(false);
  });
  test("respects rotationY", () => {
    const long = { position: [0, 0, 0] as [number, number, number], halfSize: [3, 1, 0.5] as [number, number, number], rotationY: Math.PI / 2 };
    expect(pointInVolume([0, 0, 3], long)).toBe(true);
    expect(pointInVolume([3, 0, 0], long)).toBe(false);
  });
});

describe("clampMenuPosition", () => {
  const viewport = { width: 800, height: 600 };
  const size = { width: 150, height: 100 };
  test("inside the window it does not change", () => {
    expect(clampMenuPosition({ x: 100, y: 100 }, size, viewport)).toEqual({ x: 100, y: 100 });
  });
  test("against the edges it is moved, with a margin", () => {
    expect(clampMenuPosition({ x: 790, y: 590 }, size, viewport)).toEqual({ x: 642, y: 492 });
    expect(clampMenuPosition({ x: -5, y: 0 }, size, viewport)).toEqual({ x: 8, y: 8 });
  });
});

describe("texts of the engine (i18n)", () => {
  afterEach(() => clearRegistry());

  test("registers es and en by default, and the labels come out translated", () => {
    ensureEngineTexts();
    expect(translate(ENGINE_VERB_LABEL_KEYS.talk, { locale: "es" })).toBe("Hablar");
    expect(translate(ENGINE_VERB_LABEL_KEYS.talk, { locale: "en" })).toBe("Talk");
    expect(translate(ENGINE_NO_ACTION_KEY, { locale: "en" })).toContain("don't know");
    expect(buildVerbLabels((k) => translate(k, { locale: "es" }))).toEqual({
      look: "Mirar",
      use: "Usar",
      talk: "Hablar",
    });
  });

  test("does not overwrite the keys the host has defined, and is idempotent", () => {
    registerDictionary("es", { [ENGINE_VERB_LABEL_KEYS.look]: { phrases: ["Examinar"] } });
    ensureEngineTexts();
    ensureEngineTexts();
    expect(translate(ENGINE_VERB_LABEL_KEYS.look, { locale: "es" })).toBe("Examinar");
    expect(translate(ENGINE_VERB_LABEL_KEYS.use, { locale: "es" })).toBe("Usar");
  });
});

describe("yieldsToEarlierHotspot", () => {
  const hit = (hotspotIndex?: number) => ({ object: { userData: hotspotIndex === undefined ? {} : { hotspotIndex } } });
  test("gives way to an earlier hotspot under the pointer, even if it is further away", () => {
    expect(yieldsToEarlierHotspot([hit(3), hit(), hit(1)], 3)).toBe(true);
  });
  test("does not give way to later ones or to meshes that are not hotspots", () => {
    expect(yieldsToEarlierHotspot([hit(1), hit(4), hit()], 1)).toBe(false);
  });
});
