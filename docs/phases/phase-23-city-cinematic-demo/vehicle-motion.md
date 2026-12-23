# Movimiento creíble del coche: propuesta para la demo

Alcance de Codex: estética, rig y assets. Implementación de la demo a cargo de Claude.
El [kit v2](../../../apps/web-demo/assets-src/demos/city-cinematic/motion/README.md)
contiene el modelo articulado, clips de muestra y cámaras para preparar más vistas.

## Prioridad visual

Primero contacto con el suelo, giro de ruedas y cambio suave de orientación.
Después dirección de las delanteras, cabeceo/balanceo y ralentí. Al final sonido,
condensación y detalles. Un coche con muchas partículas pero ruedas deslizándose
o carrocería flotando resulta menos creíble.

## Rodadura

Usar distancia longitudinal firmada, no un bucle de animación con fps fijo.
Con radio `r`, ángulo `theta = -s/r` en el eje Z del rig. El signo negativo corresponde
a avance +X. Con r=0.35 m y v=3 m/s, son aproximadamente 8.57 rad/s, unas 82 rpm.
Al detenerse, mantener la fase; al retroceder, invertir el giro. El motor puede
seguir al ralentí con las ruedas quietas.

Derivar `s(t)` del mismo reloj/recorrido que el coche, con longitud de arco para
curvas. Seek a un tiempo concreto debe dar la misma orientación de ruedas que
reproducir desde el comienzo. No acumular un ángulo indefinidamente con el delta
de render. En curvas, cada rueda recorre una distancia distinta: calcularla desde
su radio respecto al centro de giro si el plano permite apreciar la diferencia.

## Dirección y giro

No rotar el coche de golpe al pasar de un segmento de ruta al siguiente. Usar
orientación tangente a una curva suave, transición progresiva de dirección y
límites de giro. Las ruedas delanteras se orientan antes/durante el cambio de
rumbo; las traseras giran sobre su eje de rodadura pero no dirigen.

Para un modelo Ackermann: batalla L=2.5 m, vía T=1.8 m y radio R medido desde el
centro del eje trasero. En un giro a la izquierda:

- Delantera izquierda/interior: `atan(L / (R - T/2))`.
- Delantera derecha/exterior: `atan(L / (R + T/2))`.
- Giro a la derecha: intercambiar interior/exterior y cambiar el signo.

Con R=5 m salen aproximadamente 31.4° y 23°. El clip de muestra demuestra esa
diferencia. El recorrido actual de previs está descrito por `car-root`, no por
el eje trasero: escoger una referencia y derivar la otra antes de aplicar estas
fórmulas. Revisar el barrido completo del coche contra bordillos y columnas.

## Estados y señales

| Estado | Señales visuales propuestas |
| --- | --- |
| Apagado | Sin vibración ni giro; faros según el estado eléctrico elegido. |
| Arranque | Una sacudida pequeña y amortiguada; sonido de motor de arranque; transición al ralentí sin desplazar el coche. |
| Ralentí | Vibración subpíxel leve de carrocería; ruedas quietas; evitar temblor exagerado y parpadeos de luces. |
| Salida | Aumento progresivo de velocidad y rodadura; morro sube unas décimas de grado, después se estabiliza. |
| Crucero | Rodadura proporcional a distancia; pequeña respuesta de suspensión solo si el suelo la justifica. |
| Curva | Dirección delantera, orientación continua y leve balanceo hacia el exterior; ruedas en contacto. |
| Frenada | Morro baja suavemente, rodadura desacelera y luces de freno aumentan; sin rueda bloqueada salvo efecto narrativo explícito. |
| Parado con motor encendido | Rodadura congelada, retorno suave del balanceo y ralentí. |

El rig v2 ya tiene nodos separados para heave, pitch, roll y vibración. Los clips
solo son muestras: en conducción usar aceleración y curvatura para controlar esas
señales, con límites y amortiguación. En suelo plano no subir/bajar las ruedas
para simular ralentí. Mantener el contacto real con la superficie de carretera.

## Arte y recursos

- Llanta de cinco radios de contraste moderado y una válvula: dan referencias de
  fase. El caucho completamente liso y negro no permite leer su rotación.
- Cuatro ruedas independientes y delanteras con pivote de dirección. Pasos de
  rueda recortados: no pegar las ruedas sobre una caja sin huecos.
- Para el giro usar 3D continuo o más vistas horneadas del mismo modelo. El rig
  aporta 16 cámaras a 22.5°: falta hornear/registrar las imágenes, no son sprites
  finales ya disponibles. Separar ruedas de carrocería en la versión 2D.
- En pixel art de pocos fps, una llanta simétrica puede parecer girar al revés.
  Evaluar rodadura a la frecuencia visual del plano y evitar contrastes excesivos;
  no hacer girar el coche a una frecuencia del ciclo de David por conveniencia.
- Luces de freno y emisivos separados del albedo. Faros unidos a la carrocería;
  sus fuentes y sombras deben seguir exactamente la transformación del coche.
- `exhaust-anchor` y `engine-audio-anchor` están preparados. Audio y sprites de
  humo/condensación no se han generado. Si se usa condensación, breve y tenue al
  arrancar; no una nube negra constante que parezca una avería.
- Movimiento reducido: desactivar vibración y balanceo decorativo; conservar el
  desplazamiento, la orientación y las señales necesarias para entender la acción.

## Integración y revisión pendientes

No se ha tocado el controlador de Claude. El asset se ha abierto y muestreado
offline, sin WebGL. Revisar en el visor: malla/UVs, sombras, ausencia de flotación,
dirección en ambos sentidos, marcha atrás, parada con ralentí y cambios de plano.
La referencia de llanta es una imagen de diseño; el GLB tiene llantas geométricas,
no una textura de rueda ya recortada y aplicada. Aprobar la estética antes de
convertir las vistas en un atlas de producción.
