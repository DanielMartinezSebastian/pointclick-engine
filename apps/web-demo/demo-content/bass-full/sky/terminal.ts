// Estado del terminal de LINC (pantalla 101): las líneas que pinta su guion y las teclas que se pulsan.
export interface LincLine { pos: number; text: number }
interface LincState { open: boolean; lines: LincLine[]; /** Ficha abierta: nombre, tamaño, autoría y nota. */ sheet: number[] | null; /** Créditos del final, al pie de la imagen. */ credits: number[]; /** Mirando por una rejilla: cualquier clic vuelve. */ back: (() => void) | null }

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
  /** fnLincTextModule: posición (línea, o x si pasa de 20), texto y número de tecla que lo elige. */
  line(pos: number, text: number, button: number) {
    if (button & 0x8000 && button !== 65535) options = Array(10).fill(0);
    const key = button & 0x7fff; if (key < 10) options[key] = text;
    update({ lines: [...state.lines.filter((l) => l.pos !== pos), { pos, text }] });
  },
  setTyping(check: () => boolean) { typing = check; },
  /** Tecla del 0 al 9: elige una opción o, si el guion espera un número, lo escribe. Devuelve si ha hecho algo. */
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
