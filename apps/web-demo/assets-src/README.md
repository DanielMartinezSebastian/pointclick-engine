# Fuentes de arte (no se sirven)

Material de terceros descargado tal cual, para elegir de aquí los assets de la demo con historia (Fase 18). Esta carpeta **no** está bajo `public/`: no se sirve ni se despliega. Lo que se use en el juego se copia a `public/assets/` y se anota en el `LICENSES.md` de arte correspondiente.

## Packs

| Carpeta | Pack | Autor | Licencia | Origen | Descargado |
|---|---|---|---|---|---|
| `items/7soul-rpg-icons/` | 496 pixel art icons for medieval/fantasy RPG — 496 PNG de 34×34 | Henrique Lazarini (7Soul1) | CC0 | https://opengameart.org/node/39455 | 2026-10-10 |
| `items/idylwild-inventory/` | Idylwild's Inventory — 51 PNG de 32×32 y el `.ase` fuente | Idylwild | CC0 | https://opengameart.org/content/idylwilds-inventory | 2026-10-10 |
| `backgrounds/sci-fi-level/` | Sci Fi Level — fondo y primer plano de 5121×841 (PNG) y las capas sueltas en dos tamaños (`.tar.gz`) | Jeremy Gooch (jeremygooch.blogspot.com) | CC-BY 3.0 (también CC-BY-SA 3.0, GPL 2.0 y GPL 3.0) | https://opengameart.org/content/sci-fi-level | 2026-10-11 |
| `characters/helix-male/` | 8 Directional 2D Point and Click Male Character — una hoja de sprites (`helix_full_sheet.png`) con reposo y paseo en 8 direcciones, pensada para 64×64 | DeMoNiCaTeD | CC-BY-SA 4.0 (también GPL 3.0) | https://opengameart.org/content/8-directional-2d-point-and-click-male-character | 2026-10-11 |

Los dos packs de ítems están en dominio público (CC0): se pueden usar, modificar y redistribuir sin condiciones. La atribución no es obligatoria, pero se mantiene esta tabla.

**Sci Fi Level exige atribución** (CC-BY 3.0): donde se use hay que acreditar "Jeremy Gooch (jeremygooch.blogspot.com)", en los créditos del juego y en el `LICENSES.md` de arte.

**El personaje Helix es CC-BY-SA 4.0**: exige acreditar al autor (DeMoNiCaTeD), enlazar la licencia e indicar los cambios, y cualquier versión modificada (frames recortados, tintes, reescalados) debe publicarse con la misma licencia.

## Herramientas de preparación

**Sprite Fusion Sprite Normals**, de Hugo Duprez, queda referenciada como primera
opción para generar mapas de normales desde nuestros sprites y animaciones:
[repositorio](https://github.com/Hugo-Dz/spritefusion-sprite-normals), licencia MIT.
Conserva resolución y transparencia; permite automatización mediante CLI o WASM.

Ver [flujo de preparación e integración](../../../docs/authoring/07-sprite-normal-maps.md)
para compilar localmente, probar con David y conectar los resultados a `normalFrames`.
Estado: compilada y utilizada para generar los 35 mapas de `sprites/david-normals/`;
el laboratorio `/lab/volume` permite revisar todas las animaciones.
Se utiliza para añadir relieve a sprites existentes; la creación de nuevas poses
y animaciones requiere un flujo de autoría adicional.

## Convenciones

- Los archivos se guardan sin modificar, con su nombre original.
- Los iconos se escalan ×2 sin suavizado al copiarlos a `public/assets/`, para igualar los 64×64 de los ítems actuales.
- Antes de añadir otro pack, comprobar su licencia y anotarla aquí. El repositorio es público: solo material que permita redistribución.
