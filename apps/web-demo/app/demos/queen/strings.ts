// Lo que dice la interfaz. Los textos del juego en español están en `demo-content/queen/es.json`.
import { placeName } from "../../../demo-content/queen/places";

export type Lang = "es" | "en";
export const LANGS: { id: Lang; label: string }[] = [{ id: "es", label: "Español" }, { id: "en", label: "English" }];
const es = {
  tagline: "Una aventura gráfica de 1995, en tu navegador", continue: "Continuar", newGame: "Partida nueva", withIntro: "Con la presentación", straight: "Directamente al hotel", load: "Cargar", settings: "Opciones", quit: "Salir al inicio", back: "Volver", about: "Créditos", exit: "Más demos",
  modified: "Versión modificada y gratuita. No es un producto oficial.", english: "Voces originales en inglés, con los textos en español.", language: "Idioma", lose: "La partida automática se sustituirá. Las que hayas guardado se quedan.", 
  music: "Música", sound: "Efectos", voice: "Voces", muted: "Silencio", skip: "Saltar escena", menu: "Menú", names: "Ver nombres", journal: "Diario", view: "Vista", original: "Original", fill: "Llenar ventana", bare: "Ocultar controles · H", bareNow: "H enseña los controles · Escape abre el diario", subtitles: "Subtítulos", textSpeed: "Velocidad del texto", musicVolume: "Volumen de la música", edition: "Español", less: "Objetos anteriores", more: "Objetos siguientes", 
  slots: { title: "Partidas", save: "Guardar", load: "Cargar", slot: (n: string) => `Partida ${n}`, empty: "Vacía", corrupt: "Dañada", incompatible: "De otra versión", name: "Nombre", saveIn: (n: string) => `Guardar en ${n}`, loadFrom: (n: string) => `Cargar ${n}`, stored: "Se guardan en este navegador", back: "Volver", played: "Jugado", place: (id: string) => placeName(id, "es"), duration: (ms: number) => `${Math.floor(ms / 3600000)} h ${Math.floor(ms / 60000) % 60} min`, date: (ms: number) => new Date(ms).toLocaleDateString("es") },
  failed: "El navegador no deja guardar", end: "Fin", endText: "Has terminado Flight of the Amazon Queen.",
  aboutText: "Flight of the Amazon Queen © John Passfield y Steven Stamatiadis (Interactive Binary Illusions, 1995). Sus autores lo hicieron gratuito en 2004. Esta versión usa los datos del juego original sobre Pointclick Engine.", licence: "Leer la licencia original", original95: "El juego original", port: "Esta versión", portText: "Versión para navegador hecha con Pointclick Engine, de Daniel Martínez Sebastián. No tiene relación con los autores del juego.", engine: "Pointclick Engine en GitHub",
};
const en: typeof es = {
  tagline: "A 1995 graphic adventure, in your browser", continue: "Continue", newGame: "New game", withIntro: "With the intro", straight: "Straight to the hotel", load: "Load", settings: "Options", quit: "Quit to title", back: "Back", about: "Credits", exit: "More demos",
  modified: "Modified, free version. Not an official product.", english: "Voices and text in English.", language: "Language", lose: "The automatic save will be replaced. The games you saved stay.", 
  music: "Music", sound: "Effects", voice: "Voices", muted: "Mute", skip: "Skip scene", menu: "Menu", names: "Show names", journal: "Journal", view: "View", original: "Original", fill: "Fill window", bare: "Hide controls · H", bareNow: "H shows the controls · Escape opens the journal", subtitles: "Subtitles", textSpeed: "Text speed", musicVolume: "Music volume", edition: "English", less: "Previous items", more: "Next items", 
  slots: { title: "Saved games", save: "Save", load: "Load", slot: (n) => `Game ${n}`, empty: "Empty", corrupt: "Damaged", incompatible: "From another version", name: "Name", saveIn: (n) => `Save in ${n}`, loadFrom: (n) => `Load ${n}`, stored: "Kept in this browser", back: "Back", played: "Played", place: (id) => id, duration: (ms) => `${Math.floor(ms / 3600000)} h ${Math.floor(ms / 60000) % 60} min`, date: (ms) => new Date(ms).toLocaleDateString("en") },
  failed: "The browser won't let us save", end: "The end", endText: "You have finished Flight of the Amazon Queen.",
  aboutText: "Flight of the Amazon Queen © John Passfield and Steven Stamatiadis (Interactive Binary Illusions, 1995). Its authors made it freeware in 2004. This version runs the original game data on Pointclick Engine.", licence: "Read the original licence", original95: "The original game", port: "This version", portText: "Browser version made with Pointclick Engine, by Daniel Martínez Sebastián. Not related to the authors of the game.", engine: "Pointclick Engine on GitHub",
};
export type Strings = typeof es;
export const strings: Record<Lang, Strings> = { es, en };
