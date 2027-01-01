// How the panels are, by order: how big their letters are, how wide each side is, and back to how they were at first. The editor and the sprite lab share them.
import { done, failed } from "../result";
import type { Command } from "./command";

/** What is needed of the arrangement (`createLayout`, in the panels). */
export interface Arrangement { get(): { text: number; width: Record<"left" | "right", number> }; set(patch: { text?: number; width?: Record<"left" | "right", number> }): void; reset(): void }
export const TEXT_SIZES = [["small", 0.9, "Pequeña"], ["normal", 1, "Normal"], ["big", 1.15, "Grande"], ["huge", 1.3, "Muy grande"]] as const;

export function layoutCommands(table: Arrangement | undefined, t: (word: string) => string, menu: string): Command[] {
  if (!table) return []; const { text } = table.get();
  return [
    ...TEXT_SIZES.map(([id, size, label]): Command => ({ id: `windows.text.${id}`, menu, section: "Letra de los paneles", label: t(label), on: text === size, run: () => { table.set({ text: size }); return done(undefined); } })),
    { id: "windows.reset", menu, section: "reset", label: t("Paneles como al principio"), run: () => { table.reset(); return done(undefined); } },
    { id: "windows.width", menu, section: "orders", label: "windows.width", silent: true, args: "{ left?, right? }: how wide each side is, in pixels", run: ({ left, right }) => { const { width } = table.get(); for (const n of [left, right]) if (n !== undefined && !(typeof n === "number" && n >= 180 && n <= 1400)) return failed("bad-value", "A side measures from 180 to 1400 pixels."); table.set({ width: { left: (left as number | undefined) ?? width.left, right: (right as number | undefined) ?? width.right } }); return done(table.get().width); } },
  ];
}
