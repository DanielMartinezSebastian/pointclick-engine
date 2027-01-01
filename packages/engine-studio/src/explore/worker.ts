// Apart from the page: it has an engine of its own, so that the game that is running does not notice, and the editor does not stop.
import { look, type Asked, type Found } from "./look";

export type Told = { states: number } | { found: Found } | { wrong: string };
const tell = (told: Told) => (self as unknown as { postMessage(told: Told): void }).postMessage(told);

// What the checks say is already in their window.
console.warn = () => {};
let last = 0;
self.onmessage = ({ data }: MessageEvent<Asked>) => {
  void look(data, (states) => { const now = Date.now(); if (now - last > 150) { last = now; tell({ states }); } }).then((found) => tell({ found }), (error: unknown) => tell({ wrong: error instanceof Error ? error.message : String(error) }));
};
