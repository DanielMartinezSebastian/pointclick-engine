/** The labels of the common settings. */
export interface SettingsTexts { title: string; language: string; master: string; music: string; effects: string; voices: string; mute: string; subtitles: string; swap: string; hold: string; reset: string; back: string }

const TEXTS: Record<string, SettingsTexts> = {
  es: { title: "Opciones", language: "Idioma", master: "Volumen general", music: "Música", effects: "Efectos", voices: "Voces", mute: "Silenciar todo", subtitles: "Subtítulos", swap: "Un toque hace la acción principal", hold: "Tiempo de pulsación larga", reset: "Restablecer", back: "Volver" },
  en: { title: "Options", language: "Language", master: "Master volume", music: "Music", effects: "Effects", voices: "Voices", mute: "Mute all", subtitles: "Subtitles", swap: "One tap does the main action", hold: "Long press time", reset: "Reset", back: "Back" },
  fr: { title: "Options", language: "Langue", master: "Volume général", music: "Musique", effects: "Effets", voices: "Voix", mute: "Tout couper", subtitles: "Sous-titres", swap: "Un appui fait l’action principale", hold: "Durée de l’appui long", reset: "Réinitialiser", back: "Retour" },
  de: { title: "Optionen", language: "Sprache", master: "Gesamtlautstärke", music: "Musik", effects: "Effekte", voices: "Stimmen", mute: "Alles stumm", subtitles: "Untertitel", swap: "Ein Tippen löst die Hauptaktion aus", hold: "Dauer des langen Drückens", reset: "Zurücksetzen", back: "Zurück" },
  it: { title: "Opzioni", language: "Lingua", master: "Volume generale", music: "Musica", effects: "Effetti", voices: "Voci", mute: "Silenzia tutto", subtitles: "Sottotitoli", swap: "Un tocco fa l’azione principale", hold: "Durata della pressione lunga", reset: "Ripristina", back: "Indietro" },
  pt: { title: "Opções", language: "Idioma", master: "Volume geral", music: "Música", effects: "Efeitos", voices: "Vozes", mute: "Silenciar tudo", subtitles: "Legendas", swap: "Um toque faz a ação principal", hold: "Duração do toque longo", reset: "Repor", back: "Voltar" },
  sv: { title: "Inställningar", language: "Språk", master: "Huvudvolym", music: "Musik", effects: "Effekter", voices: "Röster", mute: "Stäng av allt", subtitles: "Undertexter", swap: "Ett tryck gör huvudhandlingen", hold: "Tid för långt tryck", reset: "Återställ", back: "Tillbaka" },
};
/** In that language or, if it is missing, in English. */
export const settingsTexts = (language: string): SettingsTexts => TEXTS[language] ?? TEXTS.en!;
