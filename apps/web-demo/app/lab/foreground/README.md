# Escenarios y primer plano

Abrir `/lab/foreground` con el servidor de la demo. Usa el motor real y un runtime aislado,
sin persistencia ni cambios en el grafo de la aventura.

El selector y los botones Anterior/Siguiente recorren siete fondos:

| Escenario | Enlace | Estado |
|---|---|---|
| Mina v2 | `/lab/foreground?scene=mine` | Dos capas de roca delanteras; cajas gris y cian translúcidas con colisión; David a ~55–60 % de la abertura de las vigas |
| Habitación | `/lab/foreground?scene=adv-room` | Por preparar |
| Pueblo | `/lab/foreground?scene=adv-town` | Caja PLACEHOLDER translúcida con colisión, sobre placa limpia |
| Backlog | `/lab/foreground?scene=adv-backlog` | Cajas con libros y estantería preparadas |
| Sala de máquinas | `/lab/foreground?scene=adv-engine` | Panel trasero abierto y cables preparados |
| Heap | `/lab/foreground?scene=adv-heap` | Rocas originales separadas y suelo limpio |
| Pasillo v1 | `/lab/foreground?scene=hallway` | Referencia visual, paseo por definir |

Los escenarios reutilizan la escala y la zona de paseo de la aventura; los ajustes de colisión
para ensayar Heap se detallan más abajo. Muestran el fondo original sin guiones, objetos interactivos
ni iluminación dinámica. «Ver solo el fondo»
oculta a David para revisar la imagen. El pasillo tiene únicamente esa vista de referencia.
Mina, Backlog, Sala de máquinas y Heap tienen capas preparadas; los otros tres fondos están disponibles para definirlas.

En Backlog se han añadido dos PNG transparentes: cajas con libros en la esquina inferior
izquierda y una estantería vista desde atrás en el borde derecho, con huecos interiores abiertos
por los que se ve a David. Los travesaños, libros, cajas y otros trastos permanecen delante de él.
La versión frontal con manuales CORE/R3F/API y más trastos se conserva y se puede abrir desde
«Frontal original guardada». Sus controles permiten ocultar cada grupo por separado.
Ambos se pintan en primer plano, también con parallax a cero; solo sus píxeles opacos ocultan al personaje.
`lab-content/foreground/backlog.ts` define los rectángulos y los puntos de prueba. Los originales,
prompts y procedencia viven en `public/assets/lab/foreground/backlog/`.

La Sala de máquinas tiene un panel industrial visto desde atrás a la izquierda, con módulos,
bornes y cables sobre un bastidor abierto; a la derecha hay bobinas y conectores muy bajos.
Los huecos tienen alfa cero y dejan ver a David. La consola central y la trampilla HEAP no
quedan cubiertas por estos assets. `lab-content/foreground/engine.ts` define su colocación.
`lab-content/foreground/presets.ts` reúne los controles, enlaces y textos de cada caso preparado.

Heap usa los mismos píxeles de las rocas delanteras del fondo, incluida la cara de damero de la
izquierda, recortados mediante máscaras nativas. Dos planos de suelo limpio cubren las rocas
pintadas debajo. Se pueden ocultar por separado y siempre quedan delante de David. En esta
prueba se retiran los bloqueadores de las dos esquinas para caminar tras ellas; se conserva
la pared lateral y no se cambia la geometría de `/adventure`. Modelo: `lab-content/foreground/heap.ts`.

«Dibujar máscaras» abre `/lab/foreground/masks?scene=...` con el fondo seleccionado.
Reutiliza el editor existente, con sus borradores separados por fondo en localStorage y su
exportación JSON. Volver a Escenarios conserva la selección. Los JPG anteriores conservan
su clave de borrador original; mina/pasillo usan su ruta PNG. El editor respeta las dimensiones
nativas y espera la imagen antes de marcarse listo. Los borradores no se aplican todavía al
renderer: se exportan para preparar los assets y montar cada caso.

## Comprobación de las rocas de la mina

1. Pulsar «Más al fondo · izquierda/derecha»: la roca oculta la parte baja de David.
2. Desactivar «Oclusión de primer plano»: aparece la parte que ocultaba la roca (comparación de diagnóstico).
3. Con la oclusión activada, pulsar «Hacia la cámara · izquierda/derecha» o caminar hacia el borde:
   la roca sigue por delante de David. No existe una línea que invierta ese orden.
4. Ocultar las rocas: aparece el suelo reconstruido, sin duplicados de roca debajo.
5. Activar seguimiento/parallax y mover a David: los dos grupos de roca se desplazan como planos.

El modelo reutilizable vive en `lab-content/foreground/mine.ts` y exporta `buildForegroundScene`
y `foregroundPlanes`. Los PNG y su procedencia están en `public/assets/lab/foreground/mine/`.
Los datos que muestra la página incluyen las máscaras y las rutas servidas, listos para copiar.
Cada escena necesita sus propios contornos y suelo reconstruido. Estas rocas son un primer
plano permanente: sin `baseZ`, con `depth` positivo incluso con cámara fija o parallax a cero.

Validación: `node e2e/smoke-foreground.mjs [http://localhost:3000]`.
Galería: `node e2e/smoke-foreground-gallery.mjs [http://localhost:3000]`.
Backlog: `node e2e/smoke-backlog-foreground.mjs [http://localhost:3000]`.
Sala de máquinas: `node e2e/smoke-engine-foreground.mjs [http://localhost:3000]`.
Heap: `node e2e/smoke-heap-foreground.mjs [http://localhost:3000]`.
Editor: `node e2e/smoke-mask-editor.mjs [http://localhost:3000]`.
Capturas en `.playwright-mcp/foreground/` y `.playwright-mcp/foreground-gallery/`.
Requieren el servidor en ejecución.
