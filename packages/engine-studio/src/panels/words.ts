// The words of the windows, in the language of the game: Spanish, or English for any other.
import { getI18nStore } from "@pointclick-engine/engine-core";
import { useSyncExternalStore } from "react";

export const EN = {
  "Escena": "Scene", "Pieza": "Piece", "Pixelado": "Pixels", "Vista de trabajo": "Work view", "Plegar": "Fold", "Abrir": "Open",
  "Suéltalo aquí": "Drop it here", "Importar modelo o imagen": "Open a model or a picture", "Archivos de la pieza": "Files of the piece",
  "También puedes arrastrarlo aquí o pegarlo. Con el ZIP del estudio, sigues donde lo dejaste.": "You can also drag it here or paste it. With the ZIP of the studio, you go on where you left it.",
  "Arrastra una pieza para moverla. Con el botón central, gira.": "Drag a piece to move it. With the middle button, it turns.",
  "Mover piezas con el ratón": "Move pieces with the mouse", "Mostrar": "Show", "Ocultar": "Hide", "Quitar": "Remove", "Descargar todo (ZIP)": "Download everything (ZIP)", "Deshacer": "Undo", "Rehacer": "Redo",
  "Altura": "Height", "Giro": "Turn", "Vista desde arriba": "Seen from above", "Columna": "Column", "Fila del pie": "Row of the foot", "Profundidad propia": "Its own depth", "Fila de profundidad": "Row of its depth",
  "Movimiento": "Movement", "Quieta": "Still", "Bloqueada": "Locked",
  "Estilo": "Style", "Elige uno…": "Choose one…", "Colores": "Colours", "Los de esta sala": "Those of this room", "Contorno": "Outline", "Sin contorno": "None", "Por fuera": "Outside", "Por dentro": "Inside",
  "Tonos de luz": "Tones of light", "De dónde viene la luz": "Where the light comes from", "Luz principal": "Main light", "Relleno": "Fill", "Contraluz": "Light from behind", "Líneas interiores": "Inner lines", "Quitar el fondo": "Take the background away", "Hoja de sprites": "Sprite sheet",
  "Brillo": "Brightness", "Saturación": "Saturation", "Trama": "Dither", "Teñir con la luz de la sala": "Tint with the light of the room", "Sin teñir": "Untinted",
  "La luz se queda pintada: si la mueves, vuelve a teñirla.": "The light stays painted: if you move it, tint it again.", "Reacciona a la luz de la sala": "The lights of the room light it",
  "La sombrean las luces del juego, también cuando cambian. Para darle una luz fija, quita «Reacciona a la luz de la sala».": "The lights of the game shade it, also when they change. To give it a fixed light, take away “The lights of the room light it”.",
  "Luces": "Lights", "Sombras": "Shadows", "Atmósfera": "Atmosphere", "Luna y estrellas": "Moon and stars", "Lluvia y niebla": "Rain and fog", "Partículas": "Particles", "Efectos de cámara": "Camera effects", "Tiempo en marcha": "Time running",
  "Calidad baja, para ir ligero": "Low quality, to go light", "Zoom": "Zoom", "Ajustado": "Fitted", "Cuadrícula de píxeles": "Grid of pixels", "Arrastra el fondo, o con el botón central, para moverte.": "Drag the background, or with the middle button, to move.",
  "Editor": "Editor", "Archivo": "File", "Edición": "Edit", "Assets": "Assets", "Vista": "View", "Juego": "Game", "Ventanas": "Windows", "Supr": "Del", "Cerrar": "Close",
  "Elige antes una pieza.": "Select a piece first.", "No hay piezas.": "There are no pieces.", "Copiar informe con la partida": "Copy a report with the game", "Salir del editor": "Leave the editor", "No hay nada que deshacer.": "There is nothing to undo.", "No hay nada que rehacer.": "There is nothing to do again.",
  "Duplicar": "Duplicate", "Seleccionar la siguiente": "Select the next one", "No seleccionar nada": "Select nothing", "Oculta": "Hidden", "Capas del juego": "Layers of the game", "Ya lo llevas.": "Already carried.", "Verlas todas": "Show them all", "Cerrarlas todas": "Close them all", "Copiado.": "Copied.", "No se ha podido copiar.": "It could not be copied.",
  "Rendimiento": "Performance", "Lo que ha tardado cada fotograma": "What each frame has taken", "Fotogramas por segundo": "Frames per second", "En los peores momentos": "At the worst moments", "Gráfica, por fotograma": "Graphics card, per frame", "no lo dice": "it does not tell",
  "Procesador, por fotograma": "Processor, per frame", "Ocupado, de lo que hay para 60": "Busy, of what there is for 60", "Llamadas de dibujo": "Draw calls", "Triángulos": "Triangles", "Texturas": "Textures", "Sombreadores": "Shaders", "Memoria de la página": "Memory of the page", "Midiendo…": "Measuring…",
  "Medir qué cuesta cada capa": "Measure what each layer costs", "Lo que cuesta cada capa": "What each layer costs", "casi nada": "almost nothing", "Copiar la medida": "Copy the figures", "Medir tres segundos y copiarlo": "Measure for three seconds and copy it",
  "Debug": "Debug", "Momento": "Moment", "Empezar desde…": "Begin from…", "Partida nueva:": "New game:", "Sala": "Room", "Elige una…": "Choose one…", "Anterior": "Previous", "Siguiente": "Next", "Objeto": "Item", "Dar objeto": "Give the item", "Ya lo llevas": "Already carried", "Añadido:": "Given:",
  "Suelo por donde se anda": "Where one walks", "Verde, por donde se anda; rojo, lo que está cerrado ahora.": "Green, where one walks; red, what is closed now.", "Copiar informe": "Copy a report", "Con la partida": "With the game",
  "Copiado: pégalo en el chat.": "Copied: paste it in the chat.", "No se ha podido copiar solo: cópialo de aquí.": "It could not be copied: take it from here.", "Se conserva lo que llevas hecho en la partida.": "What has been done in the game stays as it is.",
  // The names of the pixel engine.
  "Aventura": "Adventure", "Compacto": "Compact", "VGA de los noventa": "Nineties VGA", "Línea suave": "Soft line", "Tinta y puntos": "Ink and dots", "Ámbar grabado": "Engraved amber", "Piedra tallada": "Carved stone",
  "Colores del render": "Colours of the render", "Mi paleta": "My palette", "Expedición · 16": "Expedition · 16", "Neón · 12": "Neon · 12", "Cobre · 8": "Copper · 8", "Océano · 8": "Ocean · 8", "Grafito · 4": "Graphite · 4", "Fósforo · 4": "Phosphor · 4",
  "Ámbar · 4": "Amber · 4", "Tinta · 2": "Ink · 2", "No: es un solo dibujo": "No: it is a single drawing", "En cuadrícula": "In a grid", "Dibujos sueltos": "Loose drawings",
} as const;
export type Word = keyof typeof EN;

/** `word` is the one in Spanish. A name that is the same in both (PICO-8) is left as it is. */
export const inLanguage = (locale: string) => (word: Word | (string & {})): string => (locale.startsWith("es") ? word : (EN as Record<string, string>)[word] ?? word);
export function useWords() { const store = getI18nStore(); return inLanguage(useSyncExternalStore(store.subscribe, () => store.getState().locale, () => "es")); }
