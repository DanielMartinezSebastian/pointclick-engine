import type { GameItemConfig, GameSceneConfig } from "../runtime/types";
import type { Branch } from "./actions";
import { validateDialogue } from "./validateDialogues";
import { validateScenePlanes } from "./validatePlanes";
import { validateCharacters } from "./validateCharacters";
import { validateSceneModels } from "./validateModels";
import { validateSceneWeather } from "./validateWeather";
import { activeWalkable } from "../logic/groundAreas";
import { groundWithModels } from "../logic/models";
import { isInsideWalkable } from "../logic/walkable";
import { DEFAULT_VERBS } from "../state/verbStore";
import {
  validatePlayerLight,
  validateSceneCamera,
  validateSceneDepthScale,
  validateSceneLighting,
} from "./validateLighting";
import {
  addEdge,
  ANY_SCENE,
  refDialogKey,
  refInteraction,
  refItem,
  refScene,
  scanBranches,
  scanCondition,
  scanScript,
} from "./validateScan";
import {
  checkDuplicates,
  report,
  type ContentIssue,
  type GameContent,
  type ValidationCtx,
} from "./validateTypes";

export type { ContentIssue, GameContent } from "./validateTypes";

type Scope = { sceneId: string };

type Interactive = {
  verbs?: Partial<Record<string, Branch[]>>;
  defaultVerb?: string;
  withItem?: Partial<Record<string, Record<string, Branch[]>>>;
  useItem?: Record<string, Branch[]>;
  useItemDefault?: Branch[];
  visibleWhen?: unknown;
  cursor?: unknown;
  clickableWhen?: unknown;
};

function checkVerb(ctx: ValidationCtx, verb: string, where: string): void {
  const known = (ctx.content.verbs ?? DEFAULT_VERBS).map(({ id }) => id as string);
  if (!known.includes(verb)) report(ctx, "error", "unknown-verb", where, `unknown verb: "${verb}" (valid: ${known.join(", ")})`);
}

/** `verbs`, `withItem`, `useItem`, `useItemDefault` and `visibleWhen` are the same in hotspots and NPCs. */
function validateInteractive(ctx: ValidationCtx, at: string, e: Interactive, scope: Scope): void {
  scanCondition(ctx, e.visibleWhen, `${at} > visibleWhen`, scope);
  if (Array.isArray(e.cursor)) e.cursor.forEach((one: { when?: unknown }, i) => scanCondition(ctx, one?.when, `${at} > cursor[${i}].when`, scope));
  scanCondition(ctx, e.clickableWhen, `${at} > clickableWhen`, scope);
  for (const [verb, branches] of Object.entries(e.verbs ?? {})) {
    checkVerb(ctx, verb, `${at} > verbs.${verb}`);
    scanBranches(ctx, branches, `${at} > verbs.${verb}`, scope);
  }
  if (e.defaultVerb !== undefined) checkVerb(ctx, e.defaultVerb, `${at} > defaultVerb`);
  for (const [verb, items] of Object.entries(e.withItem ?? {})) {
    checkVerb(ctx, verb, `${at} > withItem.${verb}`);
    for (const [itemId, branches] of Object.entries(items ?? {})) {
      const where = `${at} > withItem.${verb}.${itemId}`;
      if (itemId !== "*") refItem(ctx, itemId, where, "withItem");
      scanBranches(ctx, branches, where, scope);
    }
  }
  for (const [itemId, branches] of Object.entries(e.useItem ?? {})) {
    refItem(ctx, itemId, `${at} > useItem.${itemId}`, "useItem");
    scanBranches(ctx, branches, `${at} > useItem.${itemId}`, scope);
  }
  scanBranches(ctx, e.useItemDefault, `${at} > useItemDefault`, scope);
}

function validateTransitions(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const scope = { sceneId: scene.id };
  const list = scene.transitions ?? [];
  checkDuplicates(ctx, "exit", base, list.map((t) => t.id));
  for (const t of list) {
    const at = `${base} > transition:${t.id}`;
    refScene(ctx, t.targetSceneId, `${at} > targetSceneId`, "the exit");
    addEdge(ctx, scope, t.targetSceneId);
    const req = t as { requiresItemId?: string; requiresInteractionId?: string };
    refItem(ctx, req.requiresItemId, `${at} > requiresItemId`, "the exit");
    refInteraction(ctx, scene.id, req.requiresInteractionId, `${at} > requiresInteractionId`, "the exit");
    scanCondition(ctx, t.when, `${at} > when`, scope);
    scanScript(ctx, t.blocked, `${at} > blocked`, scope);
  }
}

function validateOverlays(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const scope = { sceneId: scene.id };
  const list = scene.overlays ?? [];
  checkDuplicates(ctx, "capa", base, list.map((o) => o.id));
  for (const o of list) {
    const at = `${base} > overlay:${o.id}`;
    if (typeof o.image !== "string" || o.image.trim() === "") {
      report(ctx, "error", "empty-overlay-image", `${at} > image`, "the layer has no image");
    }
    if (o.rect && (o.rect.length !== 4 || o.rect.some((v) => !Number.isFinite(v) || v < 0 || v > 1) ||
      o.rect[2] <= 0 || o.rect[3] <= 0 || o.rect[0] + o.rect[2] > 1 || o.rect[1] + o.rect[3] > 1)) {
      report(ctx, "error", "invalid-overlay-rect", `${at} > rect`, "region outside the background, or empty");
    }
    if (o.animation && (!Array.isArray(o.animation.frames) || o.animation.frames.length === 0 ||
      o.animation.frames.some((f) => typeof f !== "string" || !f.trim()) ||
      !Number.isFinite(o.animation.fps) || o.animation.fps <= 0 || o.animation.fps > 60)) {
      report(ctx, "error", "invalid-overlay-animation", `${at} > animation`, "frames y fps (0, 60] obligatorios");
    }
    if (o.pulse && (![o.pulse.min, o.pulse.max, o.pulse.periodMs].every(Number.isFinite) ||
      o.pulse.min < 0 || o.pulse.max > 1 || o.pulse.min > o.pulse.max || o.pulse.periodMs <= 0)) {
      report(ctx, "error", "invalid-overlay-pulse", `${at} > pulse`, "opacidad [0,1] y periodo positivo obligatorios");
    }
    scanCondition(ctx, o.when, `${at} > when`, scope);
  }
}

function validateScene(ctx: ValidationCtx, scene: GameSceneConfig): void {
  const base = `scene:${scene.id}`;
  const scope = { sceneId: scene.id };
  checkDuplicates(ctx, "interaction", base, (scene.interactions ?? []).map((i) => i.id));
  for (const i of scene.interactions ?? []) {
    for (const id of i.acceptsItemIds ?? []) {
      refItem(ctx, id, `${base} > interaction:${i.id} > acceptsItemIds`, "the interaction");
    }
  }
  const hotspots = scene.hotspots ?? [];
  const npcs = scene.npcs ?? [];
  // NPCs become hotspots: they share the space of ids.
  checkDuplicates(ctx, "hotspot/NPC", base, [...hotspots.map((h) => h.id), ...npcs.map((n) => n.id)]);

  for (const h of hotspots) {
    const at = `${base} > hotspot:${h.id}`;
    refDialogKey(ctx, h.label, `${at} > label`);
    validateInteractive(ctx, at, h, scope);
  }
  for (const n of npcs) {
    const at = `${base} > npc:${n.id}`;
    refDialogKey(ctx, n.name, `${at} > name`);
    if (n.dialogueId !== undefined && !ctx.dialogueIds.has(n.dialogueId)) {
      report(ctx, "error", "unknown-dialogue", `${at} > dialogueId`, `dialogueId refers to a dialogue that does not exist: "${n.dialogueId}"`);
    }
    validateInteractive(ctx, at, n, scope);
  }

  (scene.initialItems ?? []).forEach((entry, i) => {
    const at = `${base} > initialItems[${i}]`;
    const item = entry?.item;
    scanCondition(ctx, entry?.when, `${at}.when`, scope);
    if (!item) return;
    refItem(ctx, item.itemId, `${at}.item`, "initialItems");
    if (typeof item.itemId === "string") ctx.provided.add(item.itemId);
    refScene(ctx, item.sceneId, `${at}.item`, "initialItems");
    // `interactionId` of a placed item is a free label (that of picking it up, for example): it is not checked.
  });
  scanBranches(ctx, scene.onEnter, `${base} > onEnter`, scope);
  scanBranches(ctx, scene.onLeave, `${base} > onLeave`, scope);
  validateOverlays(ctx, scene, base);
  // Walls that open with the state (`when`): their condition is checked like any other.
  (scene.walls ?? []).forEach((wall, i) => scanCondition(ctx, wall.when, `${base} > walls[${i}].when`, scope));
  validateSceneLighting(ctx, scene, base);
  validateSceneCamera(ctx, scene, base);
  validateSceneDepthScale(ctx, scene, base);
  validateSceneModels(ctx, scene, base);
  validateScenePlanes(ctx, scene, base);
  validateSceneWeather(ctx, scene, base);
  scene.music?.variants?.forEach((variant, index) => scanCondition(ctx, variant.when, `${base} > music.variants[${index}] > when`, { sceneId: scene.id }));
  validateTransitions(ctx, scene, base);
  validateWalkable(ctx, scene, base);
}

/**
 * The walkable area: a real polygon, with the spawn and the arrivals from other scenes inside it (otherwise the player would appear trapped outside
 * its edges).
 */
function validateWalkable(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const areas = scene.ground.areas ?? [], ground = groundWithModels(scene);
  checkDuplicates(ctx, "area of the floor", `${base} > ground.areas`, areas.map((area) => area.id));
  for (const area of areas) {
    const where = `${base} > ground.area:${area.id}`;
    if (area.outline.length < 3 || area.outline.flat().some((n) => !Number.isFinite(n))) report(ctx, "error", "invalid-ground-area", where, "the outline needs at least 3 finite points (x, z)");
    if (area.bridge && area.height === undefined) report(ctx, "error", "invalid-ground-area", where, "un puente necesita `height`");
    if (area.on !== undefined && !areas.some((other) => other.bridge && other.id === area.on)) report(ctx, "error", "invalid-ground-area", `${where} > on`, `there is no bridge "${area.on}"`);
    scanCondition(ctx, area.when, `${where} > when`, { sceneId: scene.id });
    scanBranches(ctx, area.onEnter, `${where} > onEnter`, { sceneId: scene.id });
  }
  // Those that open at times can have the spawn inside: only the ones that are always closed count.
  const walkable = activeWalkable({ ...ground, areas: (ground.areas ?? []).filter((area) => area.when === undefined) });
  if (!walkable) return;
  const at = `${base} > ground.walkable`;
  const rings = [walkable.outline, ...(walkable.holes ?? [])];
  if (rings.some((ring) => !Array.isArray(ring) || ring.length < 3 || ring.some((p) => !Number.isFinite(p?.[0]) || !Number.isFinite(p?.[1])))) {
    report(ctx, "error", "invalid-walkable", at, "each outline needs at least 3 finite points (x, z)");
    return;
  }
  const inside = (p: readonly number[]) => isInsideWalkable([p[0]!, p[2]!], walkable);
  if (!inside(scene.playerSpawn)) {
    report(ctx, "warning", "spawn-outside-walkable", `${base} > playerSpawn`, "the spawn is outside the walkable area");
  }
  for (const other of ctx.content.scenes) {
    for (const t of other.transitions ?? []) {
      if (t.targetSceneId === scene.id && t.spawnPosition && !inside(t.spawnPosition)) {
        report(ctx, "warning", "spawn-outside-walkable", `scene:${other.id} > transition:${t.id} > spawnPosition`, `the arrival at ${scene.id} is outside its walkable area`);
      }
    }
  }
}

function validateItem(ctx: ValidationCtx, item: GameItemConfig): void {
  for (const [other, branches] of Object.entries(item.combine ?? {})) {
    const at = `item:${item.id} > combine.${other}`;
    refItem(ctx, other, at, "combine");
    scanBranches(ctx, branches, at);
  }
  if (item.use) scanBranches(ctx, item.use, `item:${item.id} > use`);
  for (const [verb, branches] of Object.entries(item.verbs ?? {})) {
    checkVerb(ctx, verb, `item:${item.id} > verbs.${verb}`);
    scanBranches(ctx, branches, `item:${item.id} > verbs.${verb}`);
  }
}

function reachableScenes(ctx: ValidationCtx, first: string): Set<string> {
  const seen = new Set<string>();
  const stack = [first];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const next = [...(ctx.sceneEdges.get(id) ?? []), ...(ctx.sceneEdges.get(ANY_SCENE) ?? [])];
    for (const n of next) if (ctx.sceneIds.has(n)) stack.push(n);
  }
  return seen;
}

function globalWarnings(ctx: ValidationCtx): void {
  const { scenes, items } = ctx.content;
  if (scenes.length > 1) {
    const seen = reachableScenes(ctx, scenes[0].id);
    for (const s of scenes) {
      if (!seen.has(s.id)) {
        report(ctx, "warning", "unreachable-scene", `scene:${s.id}`, `scene out of reach from the first one ("${scenes[0].id}")`);
      }
    }
  }
  for (const item of items) {
    if (!ctx.provided.has(item.id)) {
      report(ctx, "warning", "unused-item", `item:${item.id}`, "no script gives it or places it (no giveItem, no placeItem, no initialItems)");
    }
  }
  for (const [flag, where] of ctx.flagsRead) {
    if (!ctx.flagsWritten.has(flag) && !ctx.content.externalFlags?.has(flag)) {
      report(ctx, "warning", "flag-never-set", where, `the flag "${flag}" is read but no script sets it`);
    }
  }
  for (const [flag, where] of ctx.flagsWritten) {
    if (!ctx.flagsRead.has(flag)) {
      report(ctx, "warning", "flag-never-read", where, `the flag "${flag}" is set but nothing reads it`);
    }
  }
}

/**
 * Checks the declarative content: broken references, duplicates and gaps in the graph. Pure: it only looks at `content`, not at stores or registries.
 * The first scene is `scenes[0]`. The warnings (flags, scenes, items) may be on purpose if the host deals with them.
 */
export function validateContent(content: GameContent): ContentIssue[] {
  const scenes = content.scenes ?? [];
  const items = content.items ?? [];
  const dialogues = content.dialogues ?? [];
  const ctx: ValidationCtx = {
    issues: [],
    content: { ...content, scenes, items },
    sceneIds: new Set(scenes.map((s) => s.id)),
    itemIds: new Set(items.map((i) => i.id)),
    dialogueIds: new Set(dialogues.map((d) => d.id)),
    interactions: new Map(scenes.map((s) => [s.id, new Set((s.interactions ?? []).map((i) => i.id))])),
    provided: new Set(),
    flagsRead: new Map(),
    flagsWritten: new Map(),
    sceneEdges: new Map(),
  };
  checkDuplicates(ctx, "escena", "scenes", scenes.map((s) => s.id));
  checkDuplicates(ctx, "item", "items", items.map((i) => i.id));
  checkDuplicates(ctx, "dialogo", "dialogues", dialogues.map((d) => d.id));

  for (const scene of scenes) validateScene(ctx, scene);
  for (const dlg of dialogues) validateDialogue(ctx, dlg);
  for (const item of items) validateItem(ctx, item);
  validateCharacters(ctx, content.characters ?? []);
  checkDuplicates(ctx, "verbo", "verbs", (content.verbs ?? []).map((v) => v.id));
  checkDuplicates(ctx, "playable character", "players", (content.players ?? []).map((p) => p.id));
  for (const { id, sceneId, items: carried } of content.players ?? []) {
    if (sceneId !== undefined) refScene(ctx, sceneId, `player:${id}`, "sceneId");
    for (const itemId of carried ?? []) { refItem(ctx, itemId, `player:${id} > items`, "items"); ctx.provided.add(itemId); }
  }
  for (const verb of content.verbs ?? []) scanBranches(ctx, verb.fallback, `verb:${verb.id} > fallback`);
  validatePlayerLight(ctx, content.playerLight);
  globalWarnings(ctx);
  return ctx.issues;
}
