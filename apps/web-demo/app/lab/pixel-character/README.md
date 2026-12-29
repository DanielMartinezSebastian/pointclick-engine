# 3D to pixels

`/lab/pixel-character`: any 3D model (a character, a chair, a whole street) drawn as pixel art, with everything the engine needs to light it. It all runs in
the browser, gives the same result every time, and uses no generative AI. The interface is in Spanish.

## In two minutes

1. **Abrir modelo…**, or drop the file on the page. GLB, GLTF, FBX, OBJ, DAE, STL, PLY, 3MF, USDZ and VOX, alone, with their textures beside them, or in a ZIP.
   Draco, Meshopt and KTX2 are supported, up to 400 MB. Twelve free models are included.
2. Choose a style. It changes how it is drawn, never the model, its movement or the camera.
3. **En el motor** shows the drawing as a game will: move the lamp with the pointer.
4. **Descargar el kit completo**.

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

`settings.ts` (options, palettes and styles), `pixels.ts` and `sheet.ts` (pure and tested), `materials.ts` and `studio.ts` (Three.js), `loadModel.ts`, `kit.ts`, and
the screen.

```bash
npx vitest run app/lab/pixel-character                       # in apps/web-demo
npm run smoke:pixel-character -- http://localhost:3000 [your models...]
```

The second one opens the saved files and checks every pixel. The models and their licences are in `public/assets/lab/pixel-character/README.md`.
