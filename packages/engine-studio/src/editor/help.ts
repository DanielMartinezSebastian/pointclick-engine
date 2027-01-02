// How things are done in the editor, by what one wants to do. `{room.edit}` is an order: it is read with the name, the menu and the key that it has today, and it can be pressed. Pure.
import { done } from "../result";
import type { Command } from "./command";

/** In Spanish and in English. */
export type Told = readonly [es: string, en: string];
export interface Topic { id: string; group: Told; title: Told; /** What it is for, if the title does not say it all. */ intro?: Told; steps: readonly Told[] }
/** What the mouse and the keys do, where there is no order to read it from. */
export interface Gesture { where: Told; does: readonly (readonly [how: Told, what: Told])[] }

const BEGIN: Told = ["Para empezar", "To begin"], ROOM: Told = ["La sala", "The room"], ART: Told = ["Dibujos y modelos", "Drawings and models"], STORY: Told = ["La historia", "The story"], END: Told = ["Terminar", "Finishing"];
export const TOPICS: readonly Topic[] = [
  { id: "around", group: BEGIN, title: ["Moverse por el editor", "Finding one's way"], steps: [
    ["Arriba están las mesas de trabajo: {table.scene}, {table.draw}, {table.light}, {table.story} y {table.try}. Cada una tiene solo lo que hace falta para eso. En {table.all} están todos los paneles.", "Above are the working tables: {table.scene}, {table.draw}, {table.light}, {table.story} and {table.try}. Each one has only what that work needs. In {table.all} there is every panel."],
    ["A los lados hay paneles con pestañas: pulsa una para verla y otra vez para plegarla.", "At both sides there are panels with tabs: press one to see it, and again to fold it."],
    ["⧉ suelta un panel como ventana. {windows.all} deja solo el juego.", "⧉ lets a panel loose as a window. {windows.all} leaves only the game."],
    ["¿No encuentras algo? {help.find}: escribe lo que quieres hacer y pulsa Intro.", "Something you cannot find? {help.find}: write what you want to do and press Enter."],
    ["Si los paneles se han descolocado: {windows.reset}.", "If the panels are all over the place: {windows.reset}."]] },
  { id: "rooms", group: BEGIN, title: ["Cambiar de sala", "Going to another room"], steps: [
    ["Pulsa su miniatura, arriba.", "Press its little picture, above."],
    ["Para hacer otra: {room.new}, o {room.new3d} si va a tener volumen.", "To make another one: {room.new}, or {room.new3d} if it is going to have volume."],
    ["Su nombre y lo que hay en ella están en {windows.room}.", "Its name, and what is in it, are in {windows.room}."]] },
  { id: "save", group: BEGIN, title: ["Guardar", "Saving"], steps: [
    ["Lo que haces se guarda solo en este navegador.", "What you do is kept by itself in this browser."],
    ["En un proyecto tuyo, mientras lo desarrollas, {file.save} lo escribe en sus archivos.", "In a project of yours, while you develop it, {file.save} writes it in its files."],
    ["Para llevártelo a otro sitio: {file.download}. Ese ZIP se abre después con {file.import}.", "To take it somewhere else: {file.download}. That ZIP is opened later with {file.import}."],
    ["{edit.undo} y {edit.redo} sirven para todo lo que se hace en el editor.", "{edit.undo} and {edit.redo} work for everything that is done in the editor."]] },

  { id: "things", group: ROOM, title: ["Poner algo que se toca, una salida o una luz", "Adding something to touch, an exit or a light"], steps: [
    ["{room.edit}: los recuadros de colores son lo que hay en la sala.", "{room.edit}: the boxes in colours are what there is in the room."],
    ["Con el botón derecho, «Añadir» donde quieras. También desde {windows.room}.", "With the right button, “Add” wherever you want. Also from {windows.room}."],
    ["Arrástralo a su sitio. Las esquinas cambian su tamaño y el punto redondo es adonde se va antes de usarlo.", "Drag it to its place. Its corners change its size, and the round dot is where one goes before using it."],
    ["Lo que pasa al tocarlo: {things.story}.", "What happens when it is touched: {things.story}."]] },
  { id: "light", group: ROOM, title: ["Cambiar la iluminación", "Changing the light"], steps: [
    ["{table.light}: solo se ven las luces. Pulsa una y arrástrala. Su borde cambia el alcance.", "{table.light}: only the lights are seen. Press one and drag it. Its edge changes how far it reaches."],
    ["Su color, su fuerza y si parpadea están en {windows.room}.", "Its colour, its strength and whether it flickers are in {windows.room}."],
    ["La luz general de la sala está en {windows.layers}.", "The light of the whole room is in {windows.layers}."],
    ["Para ver qué hace cada cosa, apágala un momento: {view.layer.lights}, {view.layer.shadows}, {view.layer.atmosphere}.", "To see what each thing does, turn it off for a moment: {view.layer.lights}, {view.layer.shadows}, {view.layer.atmosphere}."]] },
  { id: "space", group: ROOM, title: ["Ver la sala en 3D", "Seeing the room in 3D"], steps: [
    ["{space.open}. Vale para cualquier sala, también las pintadas.", "{space.open}. It works for any room, also the painted ones."],
    ["El botón central gira la escena desde cualquier vista. La rueda acerca.", "The middle button turns the scene from any view. The wheel goes closer."],
    ["Lo elegido tiene flechas: {space.grip.move}, {space.grip.turn} y {space.grip.size}.", "What is selected has arrows: {space.grip.move}, {space.grip.turn} and {space.grip.size}."],
    ["{view.preview} enseña al lado cómo se verá en el juego.", "{view.preview} shows beside it how it will be seen in the game."]] },

  { id: "bring", group: ART, title: ["Traer un modelo o una imagen", "Bringing a model or a picture"], steps: [
    ["Arrástralo a la ventana, o {file.import}. Un modelo se convierte en píxeles con los colores de la sala.", "Drag it onto the window, or {file.import}. A model is turned into pixels with the colours of the room."],
    ["Si lo que quieres es un modelo 3D de verdad: {things.add.models}. Un personaje que anda: {characters.new}.", "If what you want is a real 3D model: {things.add.models}. Somebody who walks: {characters.new}."],
    ["Cómo se dibuja (paleta, trama, contorno) está en {windows.pixels}. Hay estilos ya hechos.", "How it is drawn (palette, dither, outline) is in {windows.pixels}. There are styles already made."]] },
  { id: "fit", group: ART, title: ["Girar, colocar y encajar", "Turning, placing and fitting"], steps: [
    ["Botón central encima: a los lados gira, arriba y abajo se inclina. Con Mayús, se tumba.", "Middle button over it: sideways it turns, up and down it leans. With Shift, it lies down."],
    ["Lo elegido tiene un botón ↻ para girarlo y una esquina para el tamaño. También {edit.turn.left} y {edit.turn.right}.", "What is selected has a ↻ button to turn it and a corner for its size. Also {edit.turn.left} and {edit.turn.right}."],
    ["Los números exactos están en {windows.piece} o, si es un modelo 3D, en {windows.room}.", "The exact numbers are in {windows.piece} or, if it is a 3D model, in {windows.room}."],
    ["¿Queda detrás o delante de lo que no toca? {edit.front} y {edit.back}.", "Is it behind or in front of the wrong thing? {edit.front} and {edit.back}."]] },
  { id: "paint", group: ART, title: ["Pintar un sprite", "Painting a sprite"], steps: [
    ["Doble clic en la pieza, o {draw.open}. Para empezar de cero, {draw.new}.", "Two clicks on the piece, or {draw.open}. To begin from nothing, {draw.new}."],
    ["Coge el lápiz (B), la goma (E) o el cubo (G). Con Alt, cualquier herramienta coge el color de debajo. La rueda acerca y el botón central mueve el papel.", "Take the pencil (B), the eraser (E) or the bucket (G). With Alt, any tool takes the colour under it. The wheel goes closer, and the middle button moves the paper."],
    ["Se pinta en capas, encima del dibujo, sin estropearlo: {pixels.layer.add}.", "One paints in layers, over the drawing, without spoiling it: {pixels.layer.add}."],
    ["A la izquierda está lo que se puede dibujar en esa sala, también lo que ya traía el juego. «Fondo» quita o pone la sala detrás.", "On the left is what can be drawn on in that room, also what the game came with. “Background” takes the room away from behind, or puts it back."],
    ["{draw.back}: lo pintado ya está puesto.", "{draw.back}: what is painted is already there."]] },
  { id: "animate", group: ART, title: ["Animar fotograma a fotograma", "Animating frame by frame"], steps: [
    ["En {table.draw}, abajo están los fotogramas. {frames.repeat} para pintar el siguiente distinto o, en un sprite nuevo, {frames.empty}.", "At {table.draw}, the frames are below. {frames.repeat} to paint the next one different or, in a new sprite, {frames.empty}."],
    ["Cada fotograma se puede mover, quitar o hacer que dure más: {frames.earlier}, {frames.later}, {frames.remove}.", "Each frame can be moved, taken away or made to last longer: {frames.earlier}, {frames.later}, {frames.remove}."],
    ["«Papel cebolla» deja ver el anterior y el siguiente mientras pintas.", "“Onion skin” lets you see the one before and the one after while you paint."]] },

  { id: "story", group: STORY, title: ["Hacer que pase algo", "Making something happen"], steps: [
    ["Elige algo de la sala y abre {windows.story}.", "Select something in the room and open {windows.story}."],
    ["En «Usar», «Mirar» o «Hablar», pulsa «Que pase algo» y añade pasos: decir algo, dar un objeto, ir a otra sala…", "In “Use”, “Look at” or “Talk”, press “Make something happen” and add steps: saying something, giving an object, going to another room…"],
    ["«Solo si…» pone una condición: que haya pasado algo, o que se lleve un objeto.", "“Only if…” sets a condition: that something has happened, or that an object is carried."]] },
  { id: "talk", group: STORY, title: ["Escribir una conversación", "Writing a conversation"], steps: [
    ["Elige a alguien y {dialogue.new}.", "Select somebody and {dialogue.new}."],
    ["En {windows.dialogues} se escribe frase a frase, con sus respuestas. ▶ la reproduce desde ahí.", "In {windows.dialogues} it is written line by line, with its answers. ▶ plays it from there."]] },
  { id: "items", group: STORY, title: ["Hacer un objeto para llevar", "Making an object to carry"], steps: [
    ["{items.new}, y ponle nombre e imagen en {windows.items}.", "{items.new}, and give it a name and a picture in {windows.items}."],
    ["Déjalo en la sala, o haz que alguien lo dé con el paso «Dar un objeto».", "Leave it in the room, or make somebody give it with the step “Give an object”."]] },

  { id: "check", group: END, title: ["Comprobar que todo funciona", "Checking that everything works"], steps: [
    ["{game.check} dice qué rompe el juego y qué conviene mirar.", "{game.check} tells what breaks the game and what is worth a look."],
    ["{game.explore}: el editor la juega solo y te dice si tiene final y dónde se queda uno atascado.", "{game.explore}: the editor plays it by itself and tells you whether it has an end and where one gets stuck."],
    ["Para probar un momento concreto: {windows.debug} y {windows.play}.", "To try one moment in particular: {windows.debug} and {windows.play}."]] },
];

export const GESTURES: readonly Gesture[] = [
  { where: ["En la sala", "In the room"], does: [
    [["Arrastrar", "Drag"], ["Mover lo que hay debajo", "Move what is under it"]], [["Botón central", "Middle button"], ["Girar una pieza o un modelo; sobre el fondo, moverse", "Turn a piece or a model; over the background, move around"]], [["Botón derecho", "Right button"], ["Menú de lo que hay debajo", "Menu of what is under it"]],
    [["Doble clic", "Double click"], ["Qué pasa con ello", "What happens with it"]], [["Alt y clic", "Alt and click"], ["Elegir lo que hay detrás", "Choose what is behind"]], [["Rueda", "Wheel"], ["Acercar y alejar", "Closer and further"]], [["Flechas", "Arrows"], ["Mover lo elegido un píxel; con Mayús, ocho", "Move what is selected a pixel; with Shift, eight"]]] },
  { where: ["En la vista 3D", "In the 3D view"], does: [
    [["Botón central", "Middle button"], ["Girar lo que hay debajo o, sobre el fondo, la escena", "Turn what is under it or, over the background, the scene"]], [["Mayús y botón central", "Shift and middle button"], ["Tumbar lo que hay debajo o, sobre el fondo, desplazarse", "Lay down what is under it or, over the background, move"]], [["Botón derecho y arrastrar", "Right button and drag"], ["Desplazarse", "Move"]], [["W, E, R", "W, E, R"], ["Mover, girar, tamaño", "Move, turn, size"]], [["5, 7, 1, 3, 0", "5, 7, 1, 3, 0"], ["Libre, planta, frente, lado, juego", "Free, top, front, side, game"]]] },
  { where: ["Pintando", "Painting"], does: [
    [["B, E, G, I", "B, E, G, I"], ["Lápiz, goma, cubo, cuentagotas", "Pencil, eraser, bucket, picker"]], [["M, Q, W, T", "M, Q, W, T"], ["Seleccionar: rectángulo, lazo, varita; y mover", "Select: rectangle, lasso, wand; and move"]], [["Botón derecho", "Right button"], ["Pintar con el segundo color", "Paint with the second colour"]], [["Alt", "Alt"], ["Coger el color de debajo", "Take the colour under it"]], [["Rueda", "Wheel"], ["Acercar y alejar", "Closer and further"]], [["Botón central", "Middle button"], ["Mover el papel", "Move the paper"]], [["Coma y punto", "Comma and full stop"], ["Fotograma anterior y siguiente", "Previous and next frame"]]] },
];

/** The orders that a text names. */
export const ordersIn = (text: string): string[] => [...text.matchAll(/\{([\w.-]+)\}/g)].map(([, id]) => id!);
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Those that fit what is written, the best first. Every word has to be somewhere: in its name, its menu or its section. */
export function findCommands<T extends Pick<Command, "id" | "label" | "section" | "silent" | "why">>(commands: readonly T[], words: string, menuOf: (one: T) => string = () => ""): T[] {
  const wanted = plain(words).split(/\s+/).filter(Boolean), worth = (one: T): number => {
    const label = plain(one.label), all = `${label} ${plain(menuOf(one))} ${plain(one.section)} ${one.id}`; if (!wanted.every((word) => all.includes(word))) return 0;
    return 1 + (label.startsWith(wanted[0] ?? "") ? 4 : 0) + (wanted.every((word) => label.includes(word)) ? 3 : 0) + (wanted.some((word) => label.split(/\W+/).includes(word)) ? 2 : 0) + (one.why === undefined ? 0.5 : 0) + (/^(game\.room|windows)\./.test(one.id) ? 5 : 0);
  };
  return commands.filter(({ silent }) => !silent).map((one, i) => ({ one, i, n: worth(one) })).filter(({ n }) => n > 0).sort((a, b) => b.n - a.n || a.i - b.i).map(({ one }) => one);
}

export const DOCS = "https://pointclick-engine-web-demo.vercel.app/docs/editor";
/** The menu of help, the same in the editor of a game and in the sprite lab. */
export function helpCommands({ t, show, find, docs = DOCS }: { t: (word: string) => string; /** Its window. */ show: () => void; find: () => void; docs?: string }): Command[] {
  return [
    { id: "help.find", menu: "help", section: "help", label: t("Buscar una orden"), keys: "Ctrl+K", run: () => { find(); return done(undefined); } },
    { id: "help.open", menu: "help", section: "help", label: t("Cómo se hace"), keys: "F1", run: () => { show(); return done(undefined); } },
    { id: "help.docs", menu: "help", section: "docs", label: t("La guía completa, en la web"), run: () => { window.open(docs, "_blank", "noopener"); return done(undefined); } },
  ];
}
