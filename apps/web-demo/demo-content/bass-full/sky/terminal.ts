// State of LINC's terminal (screen 101): the lines its script paints and the keys that are pressed.
export interface LincLine { pos: number; text: number }
interface LincState { open: boolean; lines: LincLine[]; /** Open card: name, size, authorship and note. */ sheet: number[] | null; /** Credits of the ending, at the foot of the image. */ credits: number[]; /** Looking through a grille: any click goes back. */ back: (() => void) | null }

const DIGIT_TEXT = 321; // «0» a «9»
let state: LincState = { open: false, lines: [], sheet: null, credits: [], back: null };
let options: number[] = Array(10).fill(0), typed: number[] = [], finish: (() => void) | undefined, setFlag: ((name: string, value: number) => void) | undefined;
let typing = () => false;
const listeners = new Set<() => void>();
const update = (next: Partial<LincState>) => { state = { ...state, ...next }; listeners.forEach((listener) => listener()); };

export const lincTerminal = {
  get: () => state,
  subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  open(done: () => void, set: (name: string, value: number) => void) { options = Array(10).fill(0); typed = []; finish = done; setFlag = set; update({ open: true, lines: [] }); },
  close() { const done = finish; finish = undefined; update({ open: false, lines: [] }); done?.(); },
  window(sheet: number[] | null) { update({ sheet }); },
  look(back: (() => void) | null) { update({ back }); },
  credit(text: number, line: number) { const credits = text ? [...state.credits] : []; if (text) credits[line] = text; update({ credits }); },
  clear() { update({ lines: [] }); },
  /** fnLincTextModule: position (line, or x if it is over 20), text and number of the key that picks it. */
  line(pos: number, text: number, button: number) {
    if (button & 0x8000 && button !== 65535) options = Array(10).fill(0);
    const key = button & 0x7fff; if (key < 10) options[key] = text;
    update({ lines: [...state.lines.filter((l) => l.pos !== pos), { pos, text }] });
  },
  setTyping(check: () => boolean) { typing = check; },
  /** A key from 0 to 9: it picks an option or, if the script expects a number, types it. Returns whether it did anything. */
  press(key: number): boolean {
    if (typing()) {
      typed = [DIGIT_TEXT + key, ...typed].slice(0, 6);
      typed.forEach((text, i) => { setFlag?.(`v.linc_digit_${i + 1}`, text); });
      update({ lines: [...state.lines.filter((l) => l.pos < 20), ...typed.map((text, i) => ({ pos: 251 - 7 * i, text }))] });
      return true;
    }
    if (!options[key]) return false;
    setFlag?.("v.fs_command", options[key]!); return true;
  },
  cancel() { typed = []; setFlag?.("v.fs_command", 1); },
};
