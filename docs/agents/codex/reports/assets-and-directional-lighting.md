# Evaluación de assets e iluminación con volumen

Fecha: 2026-12-20. Alcance: auditoría del árbol de trabajo actual y documentación técnica externa; propuesta de producción e integración. No se han cambiado el motor, las escenas ni los assets del juego. No es una validación visual del juego en ejecución.

## Recomendación

Empezar por un frame de David con normales, una pantalla y un farol animados, y un glitch con emisión localizada. Comprobar juntos estos cuatro casos en la mina o el laboratorio antes de producir todos los mapas o rehacer fondos completos.

La relación de aspecto de los fondos ya encaja. La mejora principal será ajustar personaje/arquitectura a la misma escala, separar fuentes luminosas del fondo y añadir respuesta por píxel. Las UV ya existen en los planos: para que una luz lateral modele una cara o una manga hacen falta **normales**, además de posiciones y direcciones de luz coherentes.

## Evidencia del repositorio

Dimensiones leídas directamente con `sharp.metadata()`:

| Asset servido | Dimensiones | Evaluación |
|---|---:|---|
| `adventure/background/bg-room.jpg` | 1920 × 1080 | Mantener 16:9; revisar escala de David frente a escritorio, cama y puerta. |
| `adventure/background/town-v6/base.png` | 1672 × 941 | Prácticamente 16:9. Conservar la plaza reciente; evaluar a su zoom real, no como miniatura de todo el mapa. |
| `adventure/background/mine-base.jpg` | 1920 × 1080 | Fondo activo de mina; conservar la separación reciente en postes, cajas, farol y túnel. |
| `adventure/background/bg-backlog.jpg` | 1920 × 1080 | Revisar escala de estanterías, escalera, pedestal y NPC; separar iluminación de bombilla. |
| `adventure/background/bg-engine.jpg` | 1920 × 1080 | Buen candidato para pantallas, tuberías y piezas mecánicas independientes. |
| `adventure/background/bg-heap.jpg` | 1920 × 1080 | Conservar; ampliar trabajo de luz del magma y relieve de rocas. |
| `sprites/david/david_idle.png` | 93 × 255 | Reutilizar silueta y animación; añadir mapas antes de plantear un rediseño completo. |
| `adventure/sprites/glitch/glitch_idle.png` | 97 × 257 | Ya tiene ribetes cian/magenta dibujados; faltan emisión y luz propias en el contrato de personaje. |
| `adventure/background/mine-lantern.png` | 88 × 207 | Ya está separado; animar el interior sin hacer oscilar todo el farol. |
| `adventure/background/states/monitor-dim.png` | 305 × 110 | Ya existe un pulso visual de consola; convertirlo en animación y luz sincronizadas. |

Capacidades comprobadas en código:

- `SceneLighting` y `ScenePlane`: versión oscura y máscara emisiva; planos con parallax, grupos y profundidad. La aventura **sí** conecta estos mapas. El README del laboratorio de iluminación describe una ruta que todavía no los proporciona: no extrapolar esa limitación a la aventura.
- `SceneOverlay.animation`: secuencias de PNG con fps; `pulse`: modulación de opacidad.
- `SceneLight`: point/spot/area y perfiles steady/bulb/flame/led. No hay que reconstruir el parpadeo de llama desde cero.
- `LivingLayer`: flujo, glifos y luces que acompañan una ruta; ya se utiliza en el heap.
- `castShadow` y `shadowWalls`: hay sombras de planos y receptores de pared, con aproximaciones y un máximo de cuatro oclusores. No equivalen a autosombra volumétrica de todos los objetos.
- `CharacterSprite`: `MeshBasicMaterial`, filtrado nearest y cambio de textura por frame. `useSpriteLightTint` evalúa luz en los pies y aplica un único color al material; la transmisión de sombras se promedia entre muestras corporales.
- No existe `normalMap` en los contratos revisados de escena/plano/personaje; no se encontraron mapas de normales en la carpeta de fondos de aventura.
- El emisivo actual del fondo toma el máximo de RGB como máscara y conserva el color de la imagen iluminada. No es todavía una textura RGB de emisión HDR ni genera luz sobre otros elementos.

## Proporciones: qué ajustar antes de regenerar

`scenes.ts` declara estas alturas de personaje en el encuadre lógico de 1080 píxeles, en sus dos referencias de profundidad:

| Escena | Lejos → cerca | Porcentaje del alto lógico |
|---|---:|---:|
| Habitación | 420 → 620 px | 39–57 % |
| Backlog | 400 → 600 px | 37–56 % |
| Sala de máquinas | 430 → 620 px | 40–57 % |
| Heap | 260 → 440 px | 24–41 % |
| Mina | 90 → 540 px | 8–50 % |

Son referencias de configuración, no medidas de todos los puntos transitables ni de capturas. La interpolación, los límites y el zoom de cámara afectan al resultado. La plaza v6 tiene otra escala y seguimiento cercano: no comparar su altura nativa directamente con esta tabla.

Primera prueba propuesta: bajar un 15–25 % las referencias de David en habitación/backlog/motor y comparar con la configuración actual. Elegir por legibilidad y encaje en puertas, no por conseguir el mismo porcentaje en todas las escenas. En mina conservar la profundidad pronunciada; en heap interesa una figura más pequeña para vender la escala de la caverna.

Antes de aprobar arte nuevo, superponer David en tres posiciones transitables (lejana, media, cercana), con la cámara y UI reales. En una misma profundidad, usar como guía artística una puerta de aproximadamente 1,1–1,3 veces la altura del personaje y comprobar la holgura lateral. No comparar una puerta del fondo con un personaje de primer plano.

Si una corrección de escala basta, conservar el fondo. Si sigue fallando, redibujar el elemento o la composición que lo causa: altura de dintel, tamaño de mueble, suelo visible o punto de fuga. Regenerar un fondo entero obliga a recalibrar máscaras, hotspots, walkable, colisiones y transiciones.

Para nuevos fondos: composición maestra 16:9, por ejemplo 1920 × 1080; mantener las resoluciones nativas útiles existentes. Definir una densidad de detalle compartida con David: aumentar resolución por interpolación no aporta detalle ni corrige proporciones. Reservar márgenes para el parallax calculados a partir del recorrido máximo de cámara y comprobar sus extremos; un porcentaje fijo de margen no garantiza cobertura.

## Assets que produciría, por prioridad

Los números de frames siguientes son propuestas iniciales de producción, no límites del motor.

| Prioridad | Familia | Crear/recrear | Aprovechar |
|---|---|---|---|
| P0 | David | Normal del idle frontal, luego perfil y espalda; máscara de materiales opcional. Corregir luz pintada si contradice demasiado la iluminación móvil. | Color, transparencia, pivote y animaciones actuales. |
| P0 | Glitch NPC | Máscara emisiva de ribetes y cortes, 4–6 estados de corrupción; luz cian/magenta que siga su posición. | Frame actual y 4 frames de habla; mantener lectura facial. |
| P0 | Farol/antorcha | Interior de llama con 6–8 frames a 8–12 fps; emisión por frame; placa de soporte estática y fondo limpio detrás. | Farol recortado y perfil `flame`; compartir fase entre imagen y luz. |
| P0 | Ordenador/consola | Pantalla separada, 4–8 frames a 6–10 fps, estados apagado/error/OK, máscara emisiva y luz de área sincronizadas. | Consola, condiciones del puzzle y luces roja/verde existentes. |
| P1 | Glitches del escenario | Piezas transparentes de rejilla, grieta y damero con emisión localizada y halos discretos; versión apagada. | Geometría y motivos narrativos presentes. El magenta intencionado no es transparencia. |
| P1 | Mina | Normales de un poste, pared rocosa y caja; después suelo y resto. | Recortes, suelo limpio, sombras y mapas oscuros existentes. |
| P1 | Sala de máquinas | Normales de panel/tuberías/engranajes; separar los tramos de neón que pulsan. | Fondo, estados de consola y emisivos actuales. |
| P2 | Habitación/backlog | Correcciones selectivas de proporciones tras comparar escalas; normales de muebles y pared; lámparas separadas. | Composición general y variantes existentes. |
| P2 | Heap | Normales de rocas próximas y borde del cauce; gotas/chispas discretas si aportan lectura. | Flujo, glifos y emisión existentes. |
| P2 | Plaza v6 | Faroles/ventanas animados y normales de elementos cercanos si el prototipo lo justifica. | Integración y capas nuevas; no rehacer la plaza completa de entrada. |

Cada fuente debe entregar por separado: apariencia visible, emisión local y parámetros de luz sobre el entorno. Bloom o halo aportan resplandor visual; la luz analítica hace que el suelo, el personaje y los muebles respondan.

## Cómo conseguir volumen por píxel

### UV, normal, altura y profundidad

| Dato | Qué resuelve | Aplicación aquí |
|---|---|---|
| UV | Correspondencia entre píxel y textura. | Reutilizar las UV del plano y el mismo recorte para todos los mapas. No hace falta desenvolver un personaje 3D. |
| Normal | Orientación de la superficie en cada píxel. | Mejilla, manga, roca, madera o cara de una caja reciben distinta luz lateral. |
| Height | Relieve local, útil para derivar normales. | Herramienta de autoría; opcional en runtime. |
| Depth/posición | Distancia o posición del receptor. | Dirección y caída de luz coherentes, parallax y algunas oclusiones. El `depthMap` actual controla parallax/niebla: no es un mapa métrico universal. |
| Emisión | Píxeles que generan su propio color luminoso. | Pantalla, llama, neón y cortes del glitch. No describe qué reciben sus vecinos. |

Para el primer prototipo usar iluminación difusa estilizada por fragmento:

`color = albedo × (ambiente + Σ(colorLuz × caída × cono × transmisión × max(dot(N, L), 0))) + emisión`

`N` y `L` tienen que estar en el mismo espacio. Decodificar la normal de RGB a [-1, 1] y normalizarla. La fórmula es una propuesta para el modo con normales; no reemplazar silenciosamente la composición histórica dark/lit. Mantener el comportamiento actual cuando no se declare el nuevo modo y decidir visualmente cómo utilizar la versión oscura en él.

En David: reconstruir la posición de cada fragmento sobre su plano vertical a partir de UV, dimensiones y transformación de la malla. Transformar la normal desde la base local del sprite y calcular el vector hacia la luz en mundo. Una normal frontal y una fuente coplanar producen poca luz: ubicar las fuentes con su altura y profundidad reales y verificar también luces delante/detrás, no inventar un desplazamiento Z distinto en cada shader.

En fondos: el punto receptor no puede ser el plano lejano que contiene toda la imagen. Reutilizar la reconstrucción de suelo/paredes de `planeShadows` y `shadowWalls`, o definir receptores por pieza; añadir orientaciones de superficie coherentes. El mapa receptor actual solo está preparado en el camino de sombras: hará falta habilitar su uso para normales aunque no haya oclusores. Un mapa pintado en espacio de vista puede servir para dirección artística, pero debe declararse como tal; no mezclarlo con normales tangentes o de mundo sin transformación.

Empezar con superficies difusas. Después, una máscara sencilla distingue metal/cristal de ropa y piel para añadir reflejos suaves. Un brillo especular uniforme haría parecer plástico todo el personaje.

Esto simula volumen en la superficie. No cambia la silueta, no muestra lados ocultos y no añade automáticamente autosombras o luz visible en el aire.

### Autoría y registro

- Un normal por frame y dirección. Empezar por idle y un perfil; producir todos los mapas de paseo solo cuando estos funcionen. Puede reutilizarse un mapa únicamente entre frames cuya forma realmente coincida.
- Color, normal y emisión deben compartir lienzo, pivote, índice de frame y recorte. Una generación independiente que mueve un brazo unos píxeles invalida el registro.
- Convención propuesta: X derecha, Y arriba y Z hacia fuera del sprite; normal frontal aproximadamente RGB (128,128,255), con codificación estándar en los tres canales. Validar orientación con una esfera de prueba y luces a izquierda/derecha/arriba.
- David reutiliza el paseo lateral con `mirror: true`. Reflejar la imagen exige reflejar también la orientación X de las normales. Si se transforma la base del sprite con su escala negativa, no volver a invertir X manualmente: aplicar la corrección una sola vez.
- Filtrado nearest para conservar el carácter de los píxeles; normales sin compresión con pérdida y con normalización tras muestreo. Evitar bordes negros en zonas transparentes y en atlas; conservar el alfa de la imagen de color.
- Color y emisión RGB en sRGB; normales, profundidad, altura y máscaras numéricas en `NoColorSpace`. Una máscara escalar de emisión no tiene el mismo tratamiento que una imagen de emisión RGB.
- No derivar el relieve directamente de la luminosidad de la ilustración como resultado final: una camiseta negra no está hundida y una sombra pintada no es un valle. Separar grandes volúmenes de detalle y corregir por regiones.

Herramientas investigadas: [Laigter](https://github.com/azagaya/laigter) para una primera generación de normales y previsualización, y [SpriteIlluminator](https://www.codeandweb.com/spriteilluminator/documentation/effects) para volumen por silueta/selecciones y edición. Compararlas sobre el mismo idle antes de elegir herramienta. SpriteIlluminator documenta dos codificaciones de Z y la inversión de Y: fijar la convención al exportar para evitar mapas aparentemente válidos pero invertidos. [Documentación de exportación](https://www.codeandweb.com/spriteilluminator/documentation/export).

## Integración propuesta en este motor

1. Añadir mapas opcionales por frame a `CharacterClip`/`ResolvedSpriteAnimation`, preservándolos en todos los resolvers, incluyendo habla. Validar longitudes, dimensiones y registro. Añadir después normales opcionales a `ScenePlane` y al fondo.
2. Introducir un material de sprite con respuesta por píxel que consuma las mismas luces activas de `lightsForFrame`. Evitar multiplicar además el tinte completo de `useSpriteLightTint`: duplicaría la atenuación. Conservar selección de calidad, luces del jugador, condiciones y grupos.
3. Integrar desenfoque y normales en un único material/parche. `ensureSpriteBlur` asigna `onBeforeCompile` y `customProgramCacheKey`: dos parches independientes podrían sobrescribirse.
4. Mantener al principio la transmisión de sombra corporal existente; la normal mejora orientación, pero esa sombra seguirá siendo aproximada. Evaluar transmisión por fragmento después y con mediciones.
5. Añadir un emisor ligado al NPC para el glitch, con posición, visibilidad, estado y reloj compartidos. `CharacterDefinition` todavía no declara esa luz; `LivingLayer.emit` pertenece a planos y no sustituye automáticamente un emisor móvil de NPC.
6. Vincular imagen, emisión e intensidad de fuente a una misma fase/semilla en faroles y pantallas. Los overlays actuales permiten animación visual, pero no proporcionan por sí solos un evento de luz sincronizado ni una secuencia emisiva propia.
7. Reutilizar grupos y luces analíticas existentes. Cambiar solo a `MeshStandardMaterial` no conectaría estas luces de datos con luces nativas de Three; exigiría otra integración y revisión de sombras/composición.

Para el neón: núcleo coloreado, máscara emisiva precisa, halo controlado y una o dos fuentes representativas por conjunto. No crear una luz por píxel, letra o trozo de glitch. El shader actual limita luces a 2/4/8 en low/medium/high; comprobar la lista final de `collectLights` para que linterna, consola o glitch no desaparezcan por presupuesto. Cualquier prioridad nueva sería un cambio de motor, no algo que ya exista.

## Entrega mínima y aceptación

Primera entrega propuesta: **3 normales de poses** de David (frontal, lateral y espalda), **1 máscara emisiva de glitch**, **1 bucle de llama** y **1 bucle de pantalla** con sus emisiones, más normales de **poste, roca y panel**. Las poses requieren seleccionar o crear el frame de color correspondiente; el idle frontal no se convierte en espalda con otro mapa.

Validación del prototipo antes de extender producción:

- Misma pose, luz lateral izquierda/derecha: cambia el lado iluminado de cara y mangas, conservando el color base y la silueta.
- Paseo reflejado: el volumen sigue reaccionando al lado correcto; sin salto de pivote ni desincronización entre mapas.
- Fuente apagada: desaparecen su emisión y su aporte sobre vecinos; pantalla en rojo/verde mantiene el estado del puzzle.
- Glitch en movimiento/oculto: su luz lo sigue o desaparece; el halo no se convierte en un rectángulo de textura.
- Linterna y poste: se conserva la sombra existente. No aprobar normales solo con ambiente blanco, que disimula errores de orientación.
- Comparación en tres profundidades y formatos reales de escritorio y móvil; revisar también interfaces y extremos del parallax.
- Medir tiempo de GPU/frame y memoria en móvil con 2/4/8 luces. Sin benchmark todavía: no se afirma un coste ni una tasa de fps.

## Referencias y límites de la investigación

Fuentes externas consultadas el 2026-12-20:

- [Three.js: MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html): normales y emisión como propiedades separadas; sombreado por fragmento.
- [Three.js: gestión de color](https://threejs.org/manual/pages/color-management.html): cálculo en espacio lineal, texturas de color sRGB y datos sin espacio de color.
- [SpriteIlluminator: efectos](https://www.codeandweb.com/spriteilluminator/documentation/effects): bevel por transparencia/selección y emboss basado en luminosidad; este último requiere criterio artístico.
- [SpriteIlluminator: exportación](https://www.codeandweb.com/spriteilluminator/documentation/export): convención de ejes y codificación de normales.
- [Laigter: repositorio oficial](https://github.com/azagaya/laigter): herramienta candidata de autoría; no instalada ni probada en esta evaluación.

Comprobaciones realizadas: lectura del código citado, dimensiones con Sharp e inspección de una hoja de contacto de fondos y sprites. Se revisó también la separación de mina y plaza v6 ya presente en el árbol de trabajo. No se generaron normales definitivas, no se instalaron herramientas y no se ejecutaron smokes, tests o benchmarks porque esta entrega es documental. Los números de escala propuestos requieren comparación dentro del juego.
