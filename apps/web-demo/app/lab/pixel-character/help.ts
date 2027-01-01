// How things are done in the sprite lab, for its help. The same form as that of the editor of a game.
import type { Gesture, Topic } from "@pointclick-engine/engine-studio/panels";

const BEGIN = ["Para empezar", "To begin"] as const, DRAW = ["El dibujo", "The drawing"] as const, OUT = ["Llevárselo", "Taking it away"] as const;
export const LAB_TOPICS: readonly Topic[] = [
  { id: "what", group: BEGIN, title: ["Qué es esto", "What this is"], steps: [
    ["Convierte un modelo 3D o una imagen en un sprite de píxeles, con todo lo que el motor necesita para iluminarlo.", "It turns a 3D model or a picture into a pixel sprite, with everything that the engine needs to light it."],
    ["A la izquierda, el original sin tocar; a la derecha, el sprite. Abajo, sus fotogramas.", "On the left, the original; on the right, the sprite. Below, its frames."],
    ["¿No encuentras algo? {help.find} y escribe lo que quieres hacer.", "Something you cannot find? {help.find} and write what you want to do."]] },
  { id: "model", group: BEGIN, title: ["Convertir un modelo 3D en sprite", "Turning a 3D model into a sprite"], steps: [
    ["{file.open}, o arrástralo a la página.", "{file.open}, or drag it onto the page."],
    ["Gíralo arrastrando sobre él. Su movimiento se elige en {windows.model}.", "Turn it by dragging over it. Its movement is chosen in {windows.model}."],
    ["Elige un estilo arriba. El tamaño en píxeles está en {windows.drawing}, «Cuadrícula».", "Choose a style above. Its size in pixels is in {windows.drawing}, “Grid”."],
    ["{export.kit}: las hojas, los colores sin luz, las normales y el código.", "{export.kit}: the sheets, the colours without light, the normals and the code."]] },
  { id: "retouch", group: BEGIN, title: ["Retocar un sprite que ya tengo", "Touching up a sprite I already have"], steps: [
    ["{file.open}: vale un PNG, una hoja de sprites, un GIF o un .aseprite.", "{file.open}: a PNG, a sprite sheet, a GIF or an .aseprite will do."],
    ["{view.sprite} quita el original de en medio y deja el dibujo más grande.", "{view.sprite} takes the original out of the way and leaves the drawing bigger."],
    ["Coge una herramienta y pinta. Las capas están en {windows.paint}.", "Take a tool and paint. The layers are in {windows.paint}."],
    ["Guárdalo con {export.sheet} o {export.aseprite}.", "Save it with {export.sheet} or {export.aseprite}."]] },
  { id: "paint", group: DRAW, title: ["Pintar encima", "Painting over it"], steps: [
    ["{tool.pencil}, {tool.eraser}, {tool.fill} y {tool.picker}. Con Alt, cualquiera coge el color de debajo.", "{tool.pencil}, {tool.eraser}, {tool.fill} and {tool.picker}. With Alt, any of them takes the colour under it."],
    ["Para tocar solo una parte, selecciónala: {tool.select}, {tool.lasso} o {tool.wand}.", "To touch only one part, select it: {tool.select}, {tool.lasso} or {tool.wand}."],
    ["Lo pintado va con esa vista del modelo: si lo giras, espera; si vuelves, ahí está.", "What is painted belongs to that view of the model: if you turn it, it waits; if you go back, there it is."]] },
  { id: "animate", group: DRAW, title: ["Animar fotograma a fotograma", "Animating frame by frame"], steps: [
    ["Pulsa un fotograma de la tira para verlo. Con el botón derecho: repetirlo, moverlo, quitarlo o que dure más.", "Press a frame of the strip to see it. With the right button: repeat it, move it, take it away or make it last longer."],
    ["{view.ghosts} deja ver el anterior y el siguiente mientras pintas.", "{view.ghosts} lets you see the one before and the one after while you paint."]] },
  { id: "save", group: OUT, title: ["Guardar para seguir otro día", "Saving, to go on another day"], steps: [
    ["Se guarda solo en este navegador. {file.save} te da un ZIP que se abre aquí otra vez.", "It is kept by itself in this browser. {file.save} gives you a ZIP that is opened here again."]] },
];
export const LAB_GESTURES: readonly Gesture[] = [
  { where: ["Sobre el modelo", "Over the model"], does: [[["Arrastrar", "Drag"], ["Girarlo", "Turn it"]], [["Mayús y arrastrar, o botón central", "Shift and drag, or middle button"], ["Desplazarse", "Move"]], [["Rueda", "Wheel"], ["Acercar y alejar", "Closer and further"]], [["Doble clic", "Double click"], ["Poner ese punto en el centro", "Put that place in the middle"]]] },
  { where: ["Pintando", "Painting"], does: [[["Botón derecho", "Right button"], ["Pintar con el segundo color", "Paint with the second colour"]], [["Alt", "Alt"], ["Coger el color de debajo", "Take the colour under it"]], [["Flechas", "Arrows"], ["Mover lo seleccionado", "Move what is selected"]]] },
];
