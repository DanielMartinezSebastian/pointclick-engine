# 3D and pictures to pixels

`/lab/pixel-character`: any 3D model (a character, a chair, a whole street) or flat picture drawn as pixel art, with everything the engine needs to light it. It all runs in
the browser, gives the same result every time, and uses no generative AI. The interface is in Spanish.

## The table

It is an application: a bar with every order, panels at both sides (each can be let loose as a window, and `Shift+Tab` leaves only the canvas) and the drawing in the middle. Its furniture is that of the editor of a game (`@pointclick-engine/engine-studio/panels`).

- **Paint** over what the model draws: pencil (B), eraser (E), fill (G), picker (I, or Alt with any tool), line (L), boxes (U, J). It goes to everything that is saved. What is painted belongs to the way the model is seen: turn it and it waits; go back and it is there.
- **Undo** (Ctrl+Z) takes back a stroke, or a setting. «Historial» has every step: press one to go back to it, and give it a name to find it again. It begins anew when something else is opened, or the page is loaded again.
- **Orders by name**: `window.__editor.run("draw.set", { shadeBands: 3 })`, `draw.read` and `draw.paint` (a frame as text), `file.open`, `export.kit`… Also from a terminal or through MCP: `pointclick edit http://localhost:3000/lab/pixel-character`.

## In two minutes

1. **Abrir modelo o imagen…**, or drop the file on the page. GLB, GLTF, FBX, OBJ, DAE, STL, PLY, 3MF, USDZ and VOX, alone, with their textures beside them, or in a ZIP.
   Draco, Meshopt and KTX2 are supported, up to 400 MB. Twelve free models and nine sprite sheets are included.
   Pictures too: PNG, JPG, WebP, GIF, AVIF, BMP, SVG and the files of Aseprite or LibreSprite (`.aseprite`), with an animation for each tag. They can also be pasted.
2. Choose a style. It changes how it is drawn, never the model, its movement or the camera.
3. **En el motor** shows the drawing as a game will: move the lamp with the pointer.
4. **Descargar el kit completo**.

## Pictures

A picture stands in the lab as a card, so styles, palettes, patterns, added movements and the kit work on it as on a model. What is different:

- It is not lit again, because its light is already painted, and a picture that fills its rectangle gets no outline.
- **Its background**: a plain one is removed on opening, from the edges in, so what the drawing encloses stays, unless
  it is on a colour made to be cut out (magenta, green…). All of it can be changed in «Imagen». A photo with
  a complicated background has to be cut out somewhere else first: this does not use AI.
- **Several pictures at once** are the frames of an animation, in the order of their names. An animated GIF, WebP or PNG brings its own, up to 32, in browsers with
  `ImageDecoder`; in the others only the first one is seen.
- **A sprite sheet** is cut on opening it: each row becomes an animation, to be chosen in «Movimiento», and «Todas las filas» plays them one after another. It finds equal
  cells, or drawings placed by eye, which are aligned by their feet. If it is wrong, say how many columns and rows there are; the small view shows the cuts. The kit
  can hold several rows, each one with its own frames.
- **A sheet of a character that walks** (down, left, right, up, one row for each) can be saved as a `CharacterDefinition`: choose «Personaje que anda» in «Kit para el motor»,
  say in which order the rows come, at which one they start, and which frame is standing still.
- **Pixel art that has been enlarged** goes back to its size on opening it, also if it was stretched more one way than the other or has the noise of a JPEG.
- **What already is pixel art is not stretched**: a drawing of up to 94 px comes out pixel for pixel, on the smallest canvas where it fits, without cleaning or line.
- **Its normals are a guess**: the silhouette swells like a cushion and what is light sticks out. It is enough for the lamps of a game to go around it; «Relieve» says how much.
- There is one direction: a picture has no back.

For a whole background, raise «Lienzo» to 320 px: a 16:9 picture comes out at 320 × 180.

## Big models

A street, a house or a whole map, looked at from wherever you like.

| To | Do |
|---|---|
| go round it | drag, or the arrows |
| move over it | Shift and drag, the middle button, W A S D, or two fingers |
| come closer | the wheel, towards the pointer, or two fingers |
| look at a place | two clicks on it |
| take away a wall or a roof | «Quitar por delante» and «por detrás», in «Vista», or hide its pieces in «Piezas del modelo»: then the light comes in too |
| keep its real size | «Tamaño y origen» |
| draw several places the same way | «Vistas y secciones»: keep each view, and draw them all at once |
| draw a picture bigger than the canvas | the sections: pieces that fit together to the pixel, with a `sections.json` that says where each goes |

Choose the palette first: it is the same for every view and every section. The «Floyd» pattern does not go on from one section to the next; the others do.

## A whole scene

«Escenario» puts the drawings in a set, to see whether they fit, or to build a scene and take it to the engine.

1. Choose one of the six sets, or open your own: a picture, or a 3D model. The set is drawn apart from the figure, with its own palette, light and camera.
2. Drag the drawing, or move it with the arrows (Shift, eight pixels). In a set with volume it goes behind what stands in front of it, with nothing else to do.
3. **Con su cámara y su luz**, **Con sus colores** and **Alto en píxeles** make the model match the set. The size is always reached by drawing it again, never by stretching it.
4. **Dejarlo en la escena** leaves it there. Open another model or picture, and go on.
5. **Jugar la escena** shows it in the real engine, with someone who walks around: the model on the table, if it is «Personaje que anda», or the explorer.
6. **Descargar la escena** saves a ZIP that can be opened here again. What has been left in the scene keeps its pixels: to draw it in another way, open its model again.

| File of the scene | What it is |
|---|---|
| `background.png` | the set, without the drawings |
| `front-*.png` | what stands in a set with volume, in slices by where it touches the floor, so that someone can walk behind it |
| `glow.png`, `front-*-glow.png` | what shines by itself, if anything does |
| `pieces/` | the drawings |
| `preview.png` | all of it together |
| `name.ts` | a `GameSceneConfig` with its floor, its obstacles, its lamps and what goes in front of what |
| `scene.lab.json`, `source/` | what the lab needs to open it again |

- **A picture has no depth**: say on which row its floor begins. What is painted on it covers nobody.
- A picture between 160 × 100 and 480 × 300 is taken as pixel art and is not redrawn.
- «Altura» is for what is on top of something: how many pixels there are down to the floor.
- The lamps of the sets only light the scene when it is played.

## What "exact" means here

The four marks under the drawing are worked out on the picture that is going to be saved, not on the settings:

- **Exact pixels**: enlarged by N, each pixel is a square of N × N.
- **Clean edges**: a pixel is there or it is not. There is no half transparency.
- **Colours**: how many there really are.
- **Tight cut**: there is drawing on the four edges. The cut can fit the whole animation (every frame the same size), each frame on its own, or keep the feet in
  the middle, which is what a character of the engine needs.

## How a frame is made

1. Each layer is rendered up to 6 × 6 times larger. All of them come out of the same shader, so their silhouettes match.
2. Each pixel takes the sample closest to the average of its own: a colour that was there, not a muddy mix.
3. Loose specks go, and pinholes are filled.
4. The colours are adjusted and taken to the palette, with or without a pattern. The pattern can stick to the surface and move with it.
5. Lonely pixels take the colour around them, and the previous frame can hold a pixel that barely changes.
6. The lines are drawn, always one pixel wide. The outer one inherits the slope of what it surrounds.

## The kit

| File | What it is |
|---|---|
| `name.png` | the sheet, lit as in the lab |
| `name-albedo.png` | its colours without light |
| `name-normal.png` | which way each pixel faces: X right, Y up, Z towards the viewer |
| `name-emissive.png`, `name-depth.png`, `name-material.png` | what shines, how close it is (white, closest), and occlusion, roughness and metal |
| `name.json` | where each frame is, its anchor between the feet and its time |
| `frames/`, `name.ts` | loose frames with their normals, and a `CharacterDefinition` or a `SceneSprite` that uses them |
| `environment.png` | the light of the lab as an equirectangular picture, for reflections in scenes with volume |

For a character, leave its face towards you at 0°. Characters use the normals; a `SceneSprite` does not yet, so for objects it is better to paint the light in.

## The files

What draws is in `packages/engine-studio/src/pixel`: `settings.ts` (options, palettes and styles), `pixels.ts` and `sheet.ts` (pure and tested), `materials.ts` and `studio.ts` (Three.js),
`loadModel.ts`, `picture.ts` (pure and tested) and `openPicture.ts` for flat pictures, `spriteSheet.ts` (pure and tested) to cut sheets, `compose.ts` (pure) to put scenes together, and `kit.ts`;
`camera.ts` and `views.ts` (pure and tested) move over a model and cut a big picture into sections. Here are the screen (`PixelCharacterLab.tsx`, `OrbitViewer.tsx`, `BigModel.tsx`, `useHistory.ts`) and its scenes: `sceneKit.ts` (pure and tested), `sets.ts`, `useStage.ts`, `SceneStage.tsx`, `StagePanel.tsx` and `PlayScene.tsx`.

```bash
npx vitest run app/lab/pixel-character                       # in apps/web-demo, and `npx vitest run` in packages/engine-studio
npm run smoke:pixel-character -- http://localhost:3000 [your models...]
npm run smoke:pixel-scene -- http://localhost:3000
npm run smoke:pixel-camera -- http://localhost:3000
npm run smoke:pixel-paint -- http://localhost:3000
```

The second one opens the saved files and checks every pixel, and the third one builds, plays, saves and opens a scene. The last one moves over a block of a city and checks that two sections are the same picture as one twice as wide. The models and their licences are in `public/assets/lab/pixel-character/README.md`.

## Como el editor del juego

El taller usa los mismos paneles y las mismas herramientas que `?editor` (`@pointclick-engine/engine-studio/panels`):

- **Fotogramas** (botón derecho en la tira): repetir, adelantar, retrasar, quitar y que duren más. Lo que dura más se exporta tantas veces como dura. Por orden: `frames.*`.
- **Capas de relieve**, papel cebolla, simetría con su eje a la vista, y menús con el botón derecho.
- **Nada se pierde**: lo que se hace se guarda solo en el navegador, y vuelve al abrir la página. «Archivo › Guardar el trabajo» lo deja en un ZIP que se abre aquí mismo (`work.ts`). «Volver al Explorador» empieza de nuevo.
- **Paneles**: se ensanchan por el borde, se sueltan como ventanas y cambian de letra en «Ventanas».
