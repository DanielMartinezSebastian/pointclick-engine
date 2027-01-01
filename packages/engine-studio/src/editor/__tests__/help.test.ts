import { describe, expect, it } from "vitest";
import { findCommands, GESTURES, ordersIn, TOPICS } from "../help";

describe("the help", () => {
  it("says the same in both languages, with the same orders", () => {
    for (const { id, title, steps } of TOPICS) { expect([id, title.every(Boolean), steps.length > 0]).toEqual([id, true, true]); for (const [es, en] of steps) { expect(es).not.toBe(en); expect(ordersIn(es).sort()).toEqual(ordersIn(en).sort()); } }
    expect(new Set(TOPICS.map(({ id }) => id)).size).toBe(TOPICS.length); expect(GESTURES.every(({ does }) => does.length > 0)).toBe(true);
  });
  it("finds an order by what it is called, also without accents, and the best first", () => {
    const list = [{ id: "room.new", label: "Nueva sala", section: "room" }, { id: "room.edit", label: "Editar la sala con el ratón", section: "room" }, { id: "game.room.hall", label: "Vestíbulo", section: "Sala" }, { id: "x", label: "sala secreta", section: "orders", silent: true as const }];
    expect(findCommands(list, "raton").map(({ id }) => id)).toEqual(["room.edit"]); expect(findCommands(list, "nueva sala")[0]!.id).toBe("room.new"); expect(findCommands(list, "sala vesti").map(({ id }) => id)).toEqual(["game.room.hall"]); expect(findCommands(list, "")).toHaveLength(3); expect(findCommands(list, "dragón")).toEqual([]);
  });
});
