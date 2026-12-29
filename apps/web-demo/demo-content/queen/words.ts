// The texts of the game in Spanish. The voices are still in English, so each phrase is looked up by its original and only swapped on painting it.
export type Words = Record<string, string>;
export const loadWords = (): Promise<Words> => import("./es.json").then((file) => file.default as Words);
/** What is read: the translation, or the original if there is none. */
export const read = (words: Words | null, text: string): string => words?.[text.replaceAll("^_", "").trim()] ?? text;
