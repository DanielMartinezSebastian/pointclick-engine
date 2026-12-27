// Los textos del juego en español. Las voces siguen en inglés, así que cada frase se busca por su original y se cambia solo al pintarla.
export type Words = Record<string, string>;
export const loadWords = (): Promise<Words> => import("./es.json").then((file) => file.default as Words);
/** Lo que se lee: la traducción, o el original si no la hay. */
export const read = (words: Words | null, text: string): string => words?.[text.replaceAll("^_", "").trim()] ?? text;
