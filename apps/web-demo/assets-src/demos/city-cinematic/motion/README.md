# Coche v2: ruedas, dirección y vida mecánica

Preparación de assets para Claude. No modifica el renderer ni el reproductor de
la demo. El coche y ciudad v1 permanecen intactos.

## Entrega

- [`../models/car-rig-v2.glb`](../models/car-rig-v2.glb): modelo con pasos de rueda
  abiertos, cabina inclinada, cuatro llantas de cinco radios, válvulas y rig.
- Versiones `.gltf` y `.bin` en el mismo directorio para inspección.
- [`car-rig-v2.json`](car-rig-v2.json): nombres de nodos, ejes, dimensiones,
  comprobaciones y cámaras; contrato del asset, no API pública del motor.
- [`wheel-face-reference-v1.png`](wheel-face-reference-v1.png): referencia de llanta
  generada con `image_gen`. Su recorte y UV finales no están preparados: el GLB
  utiliza radios geométricos, no afirma tener esta imagen ya aplicada.
- [`prompts.json`](prompts.json): prompt exacto y procedencia de la referencia.
- [Plan de movimiento](../../../../../../docs/phases/phase-23-city-cinematic-demo/vehicle-motion.md).

El modelo mejora la silueta de la maqueta, pero aún necesita aprobación visual y
acabado artístico: no es una malla final texturizada del coche de referencia.

## Jerarquía y ejes

Metros, Y arriba, morro +X, lado derecho +Z. `car-root` sigue el recorrido.

```text
car-root
├─ body-heave
│  └─ body-pitch-Z
│     └─ body-roll-X
│        └─ engine-vibration
│           └─ carrocería, cristales, luces y anclajes
├─ wheel-front-left-support
│  └─ wheel-front-left-steer-Y
│     └─ wheel-front-left-spin-Z
│        └─ neumático, llanta y válvula
├─ wheel-front-right-support → steer-Y → spin-Z
├─ wheel-rear-left-support → spin-Z
├─ wheel-rear-right-support → spin-Z
└─ rear-axle-anchor
```

Rueda: radio 0.35 m. Batalla: 2.5 m. Vía: 1.8 m. Los centros de rueda están
a Y=0.35: en reposo el contacto es Y=0. El `car-root.y` debe coincidir con la
superficie real de carretera. Ojo: la carretera del blockout original llega a
Y=-0.02, pero el coche/guion original usa Y=0.1: corregir esa colocación al integrar
para evitar que parezca flotar unos 12 cm. No se ha editado la escena v1 de Claude.

- Avanzar hacia +X requiere rotación **negativa sobre Z** en los cuatro nodos spin.
  No invertir el signo por estar mirando la rueda desde el otro lado.
- Dirección positiva sobre Y gira a la izquierda, hacia -Z. Las ruedas traseras
  no tienen nodo de dirección. Para marcha atrás invertir rodadura, no la carrocería.
- Pitch positivo sobre Z levanta el morro; negativo lo baja. Roll positivo sobre X
  baja el costado derecho. Los efectos de carrocería no deben mover las ruedas
  respecto al suelo en una carretera plana.
- `rear-axle-anchor` permite definir el recorrido por el eje trasero si se usa una
  dirección Ackermann coherente. No confundirlo con una ruta por el centro del coche.

## Cinco clips de muestra

| Clip | Uso |
| --- | --- |
| `wheel-roll-preview` | Una vuelta por segundo, en el sentido de avance, para inspeccionar ejes y radios. |
| `steering-preview` | Recto → izquierda → recto → derecha → recto; rueda interior con más ángulo. |
| `engine-start-preview` | Sacudida amortiguada de 1.2 s, termina en cero; reproducir una sola vez. |
| `engine-idle-preview` | Vibración pequeña de 1.5 mm a 7.5 Hz, ciclo de 2 s. |
| `body-balance-preview` | Muestras de roll ±0.7° y pitch +0.35°/−0.5°. |

Son previsualizaciones de asset. No reproducir `wheel-roll-preview` como velocidad
fija sobre un coche que acelera/frena: el controlador real debe derivar el giro
de la distancia. El atributo `extras.loop` es intención de autoría; el host decide
el bucle. No todos los visores lo interpretan automáticamente.

## Más ángulos sin cambiar el diseño

Incluye **16 cámaras ortográficas**, `turn-view-00` a `turn-view-15`, separadas
22.5°, con altura, centro y escala constantes. Son cámaras de preparación, no 16
PNGs ya renderizados. Azimut 0 mira desde delante (+X), 90 desde el costado derecho,
180 desde atrás y 270 desde el costado izquierdo.

Para un plano cercano o un giro continuo usar el modelo 3D; para ahorrar coste en
un plano lateral se podrán hornear vistas desde este mismo rig, con ruedas aparte.
Así no dependemos de que una IA conserve exactamente carrocería y escala entre
dieciséis generaciones independientes. Conservar pivote y encuadre al exportar.

## Reproducir y comprobar sin navegador

```sh
node apps/web-demo/assets-src/generated/city-car-motion.mjs
```

El script genera solo archivos v2, abre el GLB con GLTFLoader y evalúa clips con
AnimationMixer offline: confirma dirección interior/exterior, sentido de rodadura,
valores finitos, 16 cámaras y que el ralentí no levanta las ruedas. También verifica
el alfa real de la referencia. No es una comprobación visual ni un smoke; no se
ha arrancado ningún servidor ni recompilado el motor.

Pendiente: revisar visualmente la malla, encuadres y clips; acabado UV/paleta,
render de vistas registradas, controlador de distancia/dirección, luces de freno,
sonido y efectos opcionales. Claude conserva la implementación de la demo.
