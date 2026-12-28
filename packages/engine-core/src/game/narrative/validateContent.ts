import type { GameItemConfig, GameSceneConfig } from "../runtime/types";
import type { Branch } from "./actions";
import { validateDialogue } from "./validateDialogues";
import { validateScenePlanes } from "./validatePlanes";
import { validateSceneWeather } from "./validateWeather";
import { activeWalkable } from "../logic/groundAreas";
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
  clickableWhen?: unknown;
};

function checkVerb(ctx: ValidationCtx, verb: string, where: string): void {
  const known = (ctx.content.verbs ?? DEFAULT_VERBS).map(({ id }) => id as string);
  if (!known.includes(verb)) report(ctx, "error", "unknown-verb", where, `verbo desconocido: "${verb}" (validos: ${known.join(", ")})`);
}

/** `verbs`, `withItem`, `useItem`, `useItemDefault` y `visibleWhen` son iguales en hotspots y NPCs. */
function validateInteractive(ctx: ValidationCtx, at: string, e: Interactive, scope: Scope): void {
  scanCondition(ctx, e.visibleWhen, `${at} > visibleWhen`, scope);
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
  checkDuplicates(ctx, "transicion", base, list.map((t) => t.id));
  for (const t of list) {
    const at = `${base} > transition:${t.id}`;
    refScene(ctx, t.targetSceneId, `${at} > targetSceneId`, "la transicion");
    addEdge(ctx, scope, t.targetSceneId);
    const req = t as { requiresItemId?: string; requiresInteractionId?: string };
    refItem(ctx, req.requiresItemId, `${at} > requiresItemId`, "la transicion");
    refInteraction(ctx, scene.id, req.requiresInteractionId, `${at} > requiresInteractionId`, "la transicion");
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
      report(ctx, "error", "empty-overlay-image", `${at} > image`, "la capa no tiene imagen");
    }
    if (o.rect && (o.rect.length !== 4 || o.rect.some((v) => !Number.isFinite(v) || v < 0 || v > 1) ||
      o.rect[2] <= 0 || o.rect[3] <= 0 || o.rect[0] + o.rect[2] > 1 || o.rect[1] + o.rect[3] > 1)) {
      report(ctx, "error", "invalid-overlay-rect", `${at} > rect`, "region fuera del fondo o vacia");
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
  checkDuplicates(ctx, "interaccion", base, (scene.interactions ?? []).map((i) => i.id));
  for (const i of scene.interactions ?? []) {
    for (const id of i.acceptsItemIds ?? []) {
      refItem(ctx, id, `${base} > interaction:${i.id} > acceptsItemIds`, "la interaccion");
    }
  }
  const hotspots = scene.hotspots ?? [];
  const npcs = scene.npcs ?? [];
  // Los NPC se proyectan a hotspots: comparten espacio de ids.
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
      report(ctx, "error", "unknown-dialogue", `${at} > dialogueId`, `dialogueId referencia un dialogo inexistente: "${n.dialogueId}"`);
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
    // `interactionId` de un item colocado es una etiqueta libre (p. ej. la de su recogida): no se valida.
  });
  scanBranches(ctx, scene.onEnter, `${base} > onEnter`, scope);
  scanBranches(ctx, scene.onLeave, `${base} > onLeave`, scope);
  validateOverlays(ctx, scene, base);
  // Muros que se abren con el estado (`when`): su condición se valida como las demás.
  (scene.walls ?? []).forEach((wall, i) => scanCondition(ctx, wall.when, `${base} > walls[${i}].when`, scope));
  validateSceneLighting(ctx, scene, base);
  validateSceneCamera(ctx, scene, base);
  validateSceneDepthScale(ctx, scene, base);
  validateScenePlanes(ctx, scene, base);
  validateSceneWeather(ctx, scene, base);
  scene.music?.variants?.forEach((variant, index) => scanCondition(ctx, variant.when, `${base} > music.variants[${index}] > when`, { sceneId: scene.id }));
  validateTransitions(ctx, scene, base);
  validateWalkable(ctx, scene, base);
}

/**
 * La zona transitable (20.12): un polígono de verdad, y la aparición y las llegadas desde otras
 * escenas dentro de ella (si no, el jugador aparecería encerrado fuera de los bordes).
 */
function validateWalkable(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const areas = scene.ground.areas ?? [];
  checkDuplicates(ctx, "zona del suelo", `${base} > ground.areas`, areas.map((area) => area.id));
  for (const area of areas) {
    const where = `${base} > ground.area:${area.id}`;
    if (area.outline.length < 3 || area.outline.flat().some((n) => !Number.isFinite(n))) report(ctx, "error", "invalid-ground-area", where, "el contorno necesita al menos 3 puntos (x, z) finitos");
    if (area.bridge && area.height === undefined) report(ctx, "error", "invalid-ground-area", where, "un puente necesita `height`");
    if (area.on !== undefined && !areas.some((other) => other.bridge && other.id === area.on)) report(ctx, "error", "invalid-ground-area", `${where} > on`, `no hay ningún puente "${area.on}"`);
    scanCondition(ctx, area.when, `${where} > when`, { sceneId: scene.id });
    scanBranches(ctx, area.onEnter, `${where} > onEnter`, { sceneId: scene.id });
  }
  // Las que se abren a ratos pueden tener el punto de aparición dentro: solo cuentan las cerradas siempre.
  const walkable = activeWalkable({ ...scene.ground, areas: areas.filter((area) => area.when === undefined) });
  if (!walkable) return;
  const at = `${base} > ground.walkable`;
  const rings = [walkable.outline, ...(walkable.holes ?? [])];
  if (rings.some((ring) => !Array.isArray(ring) || ring.length < 3 || ring.some((p) => !Number.isFinite(p?.[0]) || !Number.isFinite(p?.[1])))) {
    report(ctx, "error", "invalid-walkable", at, "cada contorno necesita al menos 3 puntos (x, z) finitos");
    return;
  }
  const inside = (p: readonly number[]) => isInsideWalkable([p[0]!, p[2]!], walkable);
  if (!inside(scene.playerSpawn)) {
    report(ctx, "warning", "spawn-outside-walkable", `${base} > playerSpawn`, "el punto de aparicion queda fuera de la zona transitable");
  }
  for (const other of ctx.content.scenes) {
    for (const t of other.transitions ?? []) {
      if (t.targetSceneId === scene.id && t.spawnPosition && !inside(t.spawnPosition)) {
        report(ctx, "warning", "spawn-outside-walkable", `scene:${other.id} > transition:${t.id} > spawnPosition`, `la llegada a ${scene.id} queda fuera de su zona transitable`);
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
        report(ctx, "warning", "unreachable-scene", `scene:${s.id}`, `escena inalcanzable desde la inicial ("${scenes[0].id}")`);
      }
    }
  }
  for (const item of items) {
    if (!ctx.provided.has(item.id)) {
      report(ctx, "warning", "unused-item", `item:${item.id}`, "ningun guion lo da ni lo coloca (ni giveItem, ni placeItem, ni initialItems)");
    }
  }
  for (const [flag, where] of ctx.flagsRead) {
    if (!ctx.flagsWritten.has(flag) && !ctx.content.externalFlags?.has(flag)) {
      report(ctx, "warning", "flag-never-set", where, `el flag "${flag}" se lee pero ningun guion lo escribe`);
    }
  }
  for (const [flag, where] of ctx.flagsWritten) {
    if (!ctx.flagsRead.has(flag)) {
      report(ctx, "warning", "flag-never-read", where, `el flag "${flag}" se escribe pero nada lo lee`);
    }
  }
}

/**
 * Valida el contenido declarativo: referencias rotas, duplicados y huecos del grafo.
 * Pura: solo mira `content`, no stores ni registros. La escena inicial es `scenes[0]`.
 * Los avisos (flags, escenas, items) pueden ser intencionados si los gestiona el host.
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
  checkDuplicates(ctx, "verbo", "verbs", (content.verbs ?? []).map((v) => v.id));
  checkDuplicates(ctx, "personaje jugable", "players", (content.players ?? []).map((p) => p.id));
  for (const { id, sceneId, items: carried } of content.players ?? []) {
    if (sceneId !== undefined) refScene(ctx, sceneId, `player:${id}`, "sceneId");
    for (const itemId of carried ?? []) { refItem(ctx, itemId, `player:${id} > items`, "items"); ctx.provided.add(itemId); }
  }
  for (const verb of content.verbs ?? []) scanBranches(ctx, verb.fallback, `verb:${verb.id} > fallback`);
  validatePlayerLight(ctx, content.playerLight);
  globalWarnings(ctx);
  return ctx.issues;
}
