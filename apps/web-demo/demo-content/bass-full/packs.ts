import { collectImageUrls } from "@pointclick-engine/engine-renderer-r3f";
import { CROUCHED_PLAYER_CHARACTERS, OPENING_CHARACTERS, OPENING_PLAYER_CHARACTERS } from "../bass-opening/visuals";
import { FURNACE_PLAYER_CHARACTERS, MACHINE_CHARACTERS } from "./machineVisuals";
import { SKY_CHARACTERS, SKY_PLAYER_SETS } from "./sky";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "./visuals";
import { BASS_FULL_CONTENT } from "./index";

/** Las imágenes que usa cada sala, cada personaje y cada aspecto de Foster: es decir, las que hacen falta a la vez. */
export function bassImageUsers(): Set<string>[] {
  const players = [OPENING_PLAYER_CHARACTERS, CROUCHED_PLAYER_CHARACTERS, WORKSHOP_PLAYER_CHARACTERS, FURNACE_PLAYER_CHARACTERS, ...Object.values(SKY_PLAYER_SETS)];
  const characters = [OPENING_CHARACTERS, MACHINE_CHARACTERS, SKY_CHARACTERS, ...players].flatMap((all): object[] => Object.values(all));
  return [...new Set([...BASS_FULL_CONTENT.scenes, ...characters, WORKSHOP_JOBSWORTH])].map((user) => collectImageUrls(user));
}

/** Reparte las imágenes en grupos con exactamente los mismos usuarios: quien descarga un grupo lo necesita entero. */
export function groupByUsers(users: readonly ReadonlySet<string>[]): string[][] {
  const who = new Map<string, number[]>();
  users.forEach((urls, user) => {
    for (const url of urls) {
      const list = who.get(url);
      if (list) list.push(user); else who.set(url, [user]);
    }
  });
  const groups = new Map<string, string[]>();
  for (const [url, list] of who) {
    const group = groups.get(list.join());
    if (group) group.push(url); else groups.set(list.join(), [url]);
  }
  return [...groups.values()];
}
