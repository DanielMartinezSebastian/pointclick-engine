// El idioma de los textos: el que se eligió en Ajustes o, si no, el del navegador.
import { webStorage } from "@pointclick-engine/engine-renderer-r3f";
import type { Lang } from "./strings";

const KEY = "queen:lang", listeners = new Set<() => void>();
let lang: Lang | null = null;
const stored = () => { try { return webStorage.getItem(KEY); } catch { return null; } };
export function currentLang(): Lang {
  if (lang) return lang;
  const saved = stored();
  return (lang = saved === "es" || saved === "en" ? saved : navigator.language.startsWith("es") ? "es" : "en");
}
export function chooseLang(next: Lang): void {
  lang = next;
  try { webStorage.setItem(KEY, next); } catch { /* sin almacenamiento, dura lo que la página */ }
  listeners.forEach((listener) => listener());
}
export const onLang = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
