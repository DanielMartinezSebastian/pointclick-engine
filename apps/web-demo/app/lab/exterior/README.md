# Laboratorio de exteriores — C-013

Ruta `/lab/exterior`. Runtime aislado y sin persistencia de partidas, sobre las
escenas reales que tengan planos de grupo `exterior` o `exterior-*`.

1. Elige escena y grupo. Al entrar carga la atmósfera diurna incondicional original,
   o su borrador local si ya lo guardaste.
2. Ajusta niebla, tinte, exposición, saturación y noche; o usa los cuatro presets.
   Cambian solo el grupo seleccionado.
3. Añade luces exteriores, ajusta posición XYZ, radio, intensidad, color y perfil.
   Las luces interiores y mixtas se conservan; el presupuesto nativo es compartido.
4. Recorre la cámara horizontal con el deslizador. Mueve a David dentro del rango
   de seguimiento nativo, para conservar el parallax real del motor.
5. Exporta JSON para intercambiar ajustes; TypeScript para pegar los bloques
   `atmosphere` y `lighting` con el interior original incluido. No evalúa TypeScript.

Los borradores viven en `pointclick.exterior.v1.<sceneId>`; la última escena en
`pointclick.exterior.v1.scene`. No usa claves de guardado del juego.

## Arte provisional

La aventura usa una emisiva blanca provisional (`bg-window-lit.png`). Marca todo
como luminoso e impide oscurecerlo. «Retirar emisiva blanca provisional» la elimina
solo de los planos exteriores de esta vista. Los presets activan esta opción;
al hacerlo, el exterior recibe el ambiente nativo y las luces de su grupo.

Los cielos Q-039 se sirven por `/lab/exterior/assets?image=vN.png` desde raw.
«Noche» previsualiza la última variante disponible; el selector permite cambiarla
o probar el oscurecimiento automático. No significa aprobación de arte.
Estas dos opciones son temporales y no se guardan ni exportan con la atmósfera.
Al integrar Q-040, las emisivas reales deben sustituir la blanca en la aventura.

Si no hay escenas con exterior, el catálogo prepara un pasillo con el cielo raw y
los recortes publicados de horizonte/montañas; si faltan, usa el pasillo provisional
de `/lab/planes`. No modifica ninguno de esos originales.

## Verificación

`npm run smoke:exterior`. Capturas y resultados en `.playwright-mcp/c013/`.
Lógica y tests puros en `lab-content/exterior/`; informe en
`docs/agents/codex/reports/C-013.md`.
