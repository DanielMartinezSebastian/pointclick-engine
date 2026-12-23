# Guion y diseño técnico — mini ciudad

## Secuencia propuesta: 26 segundos

| Tiempo | Plano | Movimiento y prueba de luz |
| --- | --- | --- |
| 0–5 s | General isométrico | Presentar el coche, el pórtico y el cruce; ambas luces viajan unidas al coche. |
| 5–13 s | Lateral bajo junto al pórtico | La luz alcanza pared y columnas. Los huecos cambian de claridad y las sombras se desplazan, sin iluminar a través de los pilares. |
| 13–20 s | Esquina, cámara más cercana | Seguir el giro del coche: los focos barren una fachada, desaparecen al quedar ocultos y alcanzan la siguiente cara al doblar. |
| 20–26 s | Aéreo ortográfico | Mostrar el mismo recorrido y sombras desde arriba; breve parada final y reinicio mediante corte, no teletransporte visible. |

El JSON de previs está en `assets-src/demos/city-cinematic/sequence-v1.json`.
Es una propuesta de datos, no un formato público ni un reproductor implementado.

## Espacio y kit

- Metros, Y arriba; X/Z para el suelo, coche mirando a +X en reposo.
- Parcela inicial 84×60 m. Carretera principal de ocho metros y cruce transversal.
- Cinco edificios de cajas de dos a cuatro plantas, con ventanas, azoteas y
  servicios de techo. Un pórtico adicional de siete columnas cuadradas permite
  ver los huecos sin simularlos con una textura opaca.
- Un coche de 4.2×1.8 m, ruedas separadas y dos focos como hijos del coche.
- Dos albedos se repiten con UVs a escala de mundo; tejados, asfalto, vidrio y
  coche usan colores/materiales simples en esta primera versión.
- Cristales/ventanas son superficies de preproducción; no hay interiores reales,
  agujeros booleanos ni puertas funcionales. El pórtico sí está abierto físicamente.

## Sombras y geometría

Para el primer prototipo usar luces spot reales sobre mallas con normales de
geometría, receptores de sombra en suelo y fachadas y oclusores en columnas y
esquinas. No generar el volumen principal del edificio desde la luminosidad de
una imagen. Los normales de detalle se pueden añadir después, suaves y por material.

Los halos, destellos y conos visibles son efectos separados: deben respetar la
visibilidad de la fuente y no sustituir la luz que recibe la pared. No pintar un
haz dentro de la textura de la carretera o del coche. Los materiales emisivos no
iluminan por sí mismos a sus vecinos con el pipeline previsto.

El sistema 2.5D existente proyecta luces y sombras sobre fondos/planos de Adventure.
No afirmar que sirve sin cambios para cámaras libres, vista aérea o las caras
laterales de una ciudad 3D. La tarea 02 debe resolver la adaptación del renderer
antes de ofrecer una API pública nueva.

## Reproductor futuro

- Timeline en segundos del reloj de juego: posición, orientación, ruedas, cámaras,
  focos y señales de entrada/salida de plano deben derivarse del mismo tiempo.
- Play/pausa, reinicio, scrub y velocidad sin mutar la partida de Adventure.
- Evaluación absoluta: ir a t=14 directamente debe producir el mismo estado que
  reproducir desde t=0. No integrar desplazamiento sumando `delta` indefinidamente.
- Curva del coche suavizada y orientación tangente; conservar el radio de giro,
  revisar el barrido del vehículo contra bordillos y edificios antes de aprobarlo.
- Movimiento reducido: cámaras fijas y cortes, sin recorridos aéreos prolongados.
- Datos de core sin React/Three; cámaras, luces y modelos los interpreta el adaptador.

## Presupuestos iniciales por verificar

- Dos focos móviles con sombra, mapas de 1024 como punto de partida en escritorio;
  probar un solo mapa o resolución menor en calidad reducida.
- Luz ambiental baja pero legible; sin una luz dinámica por ventana.
- Agrupar/instanciar ventanas, columnas y detalles antes de medir la demo final.
  El blockout tiene 248 nodos; las 38 mallas compartidas no implican 38 draw calls.
- Objetivo inicial 60 fps en escritorio y 30 fps en dispositivo móvil de referencia,
  pendiente de medir. No se ha realizado benchmark con estos assets.
- Validar densidad visual de las texturas y costuras UV. Los PNG generados son
  borradores de material, no certificados de pixel perfect ni tiles ya aprobados.
