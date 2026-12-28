# Plantillas: propuesta del paso 0

28-12-2026 · Propuesta de Codex, revisada por Claude. Ejecuta la preparación del
[plan de assets](template-assets-plan.md). Abierto solo T-001.

## Revisión de Claude (28-12-2026): aprobado con cambios

El owner pidió esta revisión. Historia, solución, estilo, coordenadas y contrato valen como base; `validate-step-0.mjs` vuelve a pasar.
**Estos cambios mandan sobre lo que digan los demás documentos:**

1. **La plantilla pequeña se queda como la de serie.** Dos salas en un archivo es lo que mejor se lee para empezar. `mist-post` es una segunda
   (`npm create pointclick-game mi-juego -- --template mist-post`), con su carpeta; no se copia sobre `template/public/art/`.
2. **El juego y su portada, en inglés**, como la plantilla actual y todo lo público (P5 del ROADMAP); el español, como segundo idioma. **Sin logotipo
   dibujado**: el título es texto, para que cada cual ponga el suyo. Fuera `logo.png`.
3. **Menos fotogramas, para que salgan coherentes**: el oeste es el este en espejo (`mirror` del motor; que la cartera cambie de lado es lo habitual en
   el género). Nara: 3 quieta, 18 andando, 6 hablando y 4 cogiendo = 31. Miro y Sila: 2 quietos y 3 hablando cada uno = 10. De 64 a 41.
4. **WebP y menos de 3 MB en total** para lo que se publica. Las capas de estado, recortadas a lo que cambia, no de 1920×1080.
5. **Un pedido abierto cada vez.** Tras Nara, un fotograma de andar y la sala 1; si el conjunto no convence en el juego, se para ahí.

**Queda para el owner**: la licencia exacta (propuesta, CC0-1.0) antes de publicar, y el visto bueno a Nara cuando esté dibujada.

## Decisiones propuestas

| Tema | Propuesta concreta |
|---|---|
| Plantillas | A: dos botones; B: ocho verbos. Un contenido y un juego de assets compartidos |
| A | Clic primario: acción contextual; secundario: mirar. En táctil, mirar también accesible mediante botón |
| B | Mirar, usar, hablar, coger, abrir, cerrar, dar y empujar; etiquetas traducibles fuera de las imágenes |
| Historia | **El correo de la niebla**, identificador técnico `mist-post` |
| Escena | 1920×1080, cámara por defecto de `sceneAuthoring()`, posiciones en píxeles |
| Personaje | Lienzo de frame 256×384; altura proyectada del lienzo 256–320 px según profundidad |
| Estilo | Pixel art moderno, luz de tarde y materiales de una estación postal de montaña |
| Licencia | Propuesta CC0-1.0 para todo el arte de las plantillas, con declaración explícita de generación con IA |

Los verbos de B expresan las mismas acciones que A: coger toma objetos, abrir abre el armario,
usar aplica el aceite y la manivela, dar entrega la carta al mecanismo. Cerrar y empujar tienen
respuestas cuando no resuelven nada. Ninguna interfaz cambia condiciones, inventario ni solución.
La duración objetivo es 8–10 minutos de primera partida; se medirá cuando exista el juego.

## Historia y solución (una página)

En una pequeña estación postal entre montañas, la niebla está a punto de cubrir el valle.
**Nara**, una cartera en su primer turno, debe despachar la última carta antes del cierre.
La linterna de señales del tejado está parada: sin ella, el receptor del otro lado del valle
no puede confirmar la entrega. No hay cuenta atrás ni posibilidad de perder la carta.

1. **Patio de las sacas** (`room-1`). Piedra clara, madera pintada y acento verde agua.
   Nara empieza con una carta en el inventario. Puede recoger un cordel de un gancho y ve
   una llave caída bajo una rejilla. La única puerta lleva al taller. El suelo central queda libre.
2. **Taller de clasificación** (`room-2`). Roble, latón y acento ámbar.
   **Miro**, encargado del correo, explica en una conversación con opciones que la llave
   abre el armario del mantenimiento. Al preguntarle cómo recuperarla permite coger el imán
   del banco. Cordel + imán producen un **imán con cordel**. Al usarlo sobre la rejilla del patio,
   se retira esa herramienta y se obtiene la llave. La llave abre el armario y se consume;
   dentro hay una **manivela** y una **aceitera**. Una escalera lateral sube a la terraza.
3. **Terraza de señales** (`room-3`). Cielo violeta, cobre y acento coral.
   **Sila**, cuidadora de la linterna, ofrece una pista gradual: primero lubricar el eje,
   después montar y girar la manivela. La terraza se puede visitar desde el principio.
   Usar la aceitera en el eje y luego la manivela en el torno consume ambos objetos y activa
   la linterna. Intentarlo en otro orden solo da una pista y conserva los objetos.
   Nara deposita la carta en el buzón de despacho; la tapa se abre, una luz de respuesta
   aparece en el valle y recibe un **resguardo**. Frase final, estado `game.over` y regreso al título.

El inventario tiene ocho identidades: carta, cordel, imán, imán con cordel, llave, manivela,
aceitera y resguardo. Carta y resguardo se distinguen por silueta y sello, sin texto dibujado.
Los intentos repetidos y las combinaciones erróneas responden sin quitar objetos. El guardado
recuerda objetos recogidos, permiso de Miro, armario abierto, eje lubricado, linterna y final.

## Material preparado

- [Biblia de estilo propuesta](template-assets/style-template.md). Al aprobarla, opus la instala
  junto a `apps/web-demo/assets-src/generated/style.md`, con el nombre `style-template.md`.
- [Contrato de archivos, animaciones y orden de pedidos](template-assets/asset-contract.md).
- [Coordenadas de las tres salas](template-assets/layout.json), para conversión con el core actual.
  Son una maqueta geométrica: después habrá que ajustar el arte aprobado a estos anclajes.
- [T-001: referencia frontal de Nara](template-assets/T-001.md). Prompt listo para pasar a la cola;
  sin referencias externas ni sprites de la demo.

## Comprobación técnica del borrador

Con el core compilado disponible, `node output/template-assets/validate-step-0.mjs` termina
con exit 0: tres salas, 21 puntos dentro del suelo, 106 rutas completas entre accesos y
aproximaciones, diez cajas de hotspot y cero incidencias de `validateContent`. Las rutas
incluyen obstáculos provisionales para los pies de los NPC. Error máximo de ida y vuelta
píxel/mundo: 0,251 px; once enlaces locales comprobados. Resultado guardado en
`output/template-assets/step-0-validation.json`. No es un smoke ni valida arte o guiones.

## Cierre del paso y siguiente ejecución

El plan reserva expresamente este paso al owner con opus: «Hasta que existan 1–4, todos los
pedidos de abajo van en `[-]`». Hace falta confirmar la propuesta anterior o indicar los cambios.
No se han creado entradas `[ ]`, imágenes ni assets aprobados.

Tras esa decisión, opus publica estilo y prompt, añade **solo T-001** como `[ ]` a `QUEUE.md`
y deja los demás grupos en `[-]`. Codex genera una referencia frontal con `image_gen` integrado,
la inspecciona y conserva el original. No genera una animación a partir de una referencia sin revisar.

Antes de aprobar la referencia para producción se necesita un montaje mínimo de la plantilla
con ese frame, un fondo provisional de calibración, revisión en pantalla y su smoke. Ese montaje
no es una aprobación de los futuros fondos. Después se genera la sala 1 y se comprueba la escala
con Nara; las demás salas se producen una por una con la sala 1 aprobada como referencia de paleta.

La aprobación final exige, en ambas interfaces, recorrido completo, combinación de objetos,
conversación, guardado/carga y final. `npm run smoke` aún no existe en la plantilla actual:
la integración tendrá que añadirlo y ampliar el recorrido de `npm run smoke:create` del repositorio.
No se declara completado ese gate por validar solamente estas coordenadas.
