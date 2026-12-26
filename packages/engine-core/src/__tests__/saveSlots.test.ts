import { describe, expect, it } from "vitest";
import { createSaveSlots, SAVE_FORMAT_VERSION, type GameSnapshot, type KeyValueStoragePort } from "../index";

/** Almacén con un tope de caracteres, que lanza al pasarse como `localStorage`. */
function limited(limit = Infinity) {
  const data = new Map<string, string>();
  const storage: KeyValueStoragePort = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      const others = [...data].reduce((n, [k, v]) => (k === key ? n : n + v.length), 0);
      if (others + value.length > limit) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
    removeItem: (key) => { data.delete(key); },
  };
  return { data, storage };
}
const snapshot = (sceneId: string): GameSnapshot => ({
  version: SAVE_FORMAT_VERSION, sceneId, playerPosition: [1, 0, 2], inventory: [null], placedItems: [], seededSceneIds: [], flags: { door: true }, visitedSceneIds: [sceneId],
});
const info = (name: string, savedAt: number, thumbnail?: string) => ({ name, savedAt, playedMs: 5000, ...(thumbnail ? { thumbnail } : {}) });

describe("createSaveSlots", () => {
  it("guarda, enseña y carga cada ranura por separado", () => {
    const { storage } = limited(), slots = createSaveSlots(storage, { gameId: "demo" });
    expect(slots.list()).toHaveLength(6);
    expect(slots.latest()).toBeNull();
    expect(slots.save(1, snapshot("hall"), info("Entrada", 100, "data:image/png;base64,AA"))).toEqual({ ok: true });
    expect(slots.save(4, snapshot("roof"), info("Azotea", 200))).toEqual({ ok: true });
    expect(slots.list().map((s) => s.status)).toEqual(["empty", "saved", "empty", "empty", "saved", "empty"]);
    expect(slots.list()[1]).toMatchObject({ info: { name: "Entrada", sceneId: "hall", playedMs: 5000, thumbnail: "data:image/png;base64,AA" } });
    expect(slots.latest()?.index).toBe(4);
    expect(slots.load(1)).toEqual(snapshot("hall"));
    slots.remove(4);
    expect(slots.latest()?.index).toBe(1);
  });

  it("dos juegos no se pisan", () => {
    const { storage } = limited();
    createSaveSlots(storage, { gameId: "a" }).save(0, snapshot("x"), info("x", 1));
    expect(createSaveSlots(storage, { gameId: "b" }).load(0)).toBeNull();
  });

  it("sin sitio para la miniatura, guarda sin ella; sin sitio para nada, conserva la anterior", () => {
    const small = JSON.stringify(snapshot("hall")).length + 120;
    const { storage, data } = limited(small), slots = createSaveSlots(storage, { gameId: "demo" });
    expect(slots.save(0, snapshot("hall"), info("Uno", 1, `data:image/png;base64,${"A".repeat(500)}`)).ok).toBe(true);
    expect(slots.list()[0]).toMatchObject({ status: "saved", info: { name: "Uno" } });
    const before = data.get("demo:slot-0");
    const big = { ...snapshot("roof"), flags: { text: "x".repeat(1000) } };
    expect(slots.save(0, big, info("Dos", 2)).ok).toBe(false);
    expect(data.get("demo:slot-0")).toBe(before);
    expect(slots.load(0)?.sceneId).toBe("hall");
  });

  it("un almacén que no guarda nada no cuenta como éxito", () => {
    const slots = createSaveSlots({ getItem: () => null, setItem: () => {} }, { gameId: "demo" });
    expect(slots.save(0, snapshot("hall"), info("Uno", 1)).ok).toBe(false);
  });

  it("distingue lo ilegible de lo guardado por otra versión, y no lo borra", () => {
    const { storage, data } = limited(), slots = createSaveSlots(storage, { gameId: "demo" });
    data.set("demo:slot-0", "{roto");
    data.set("demo:slot-1", JSON.stringify({ info: {}, snapshot: { ...snapshot("x"), version: 99 } }));
    data.set("demo:slot-2", JSON.stringify({ info: {}, snapshot: { version: SAVE_FORMAT_VERSION } }));
    expect(slots.list().slice(0, 3).map((s) => s.status)).toEqual(["corrupt", "incompatible", "corrupt"]);
    expect(slots.load(0)).toBeNull();
    expect(slots.load(1)).toBeNull();
    expect(slots.latest()).toBeNull();
    expect(data.size).toBe(3);
  });
});
