# Fuera de señal: el vestíbulo

Prueba de aspecto, estela y tamaños para la aventura propuesta en `docs/design/fuera-de-senal`. No es la aventura, que está en `/demos/out-of-signal` y usa las mismas piezas (`app/components/signal`).

| Archivo | Qué hace |
| --- | --- |
| `lab-content/signal/scene.ts` | La sala como contenido del motor: suelo, muebles que se chocan, luces, y qué objetos se contagian (`VESTIBULE_ROOM`) |
| `components/signal/VestibuleSet.tsx` | Lo que solo se ve: paredes, puerta, lámparas, televisor, noche |
| `components/signal/trail.ts` | El recorrido y su desgaste, sin pantalla. Marcas por distancia, no por fotogramas; 64 como mucho |
| `components/signal/view.ts` | Qué trozo del cuadro 3:2 se ve. La altura visible es la misma en vertical y en horizontal |
| `components/signal/SignalPass.tsx` | Toma la cámara y el pintado: la sala y ella por separado, en pequeño; la composición; y la ampliación a píxeles enteros |
| `components/signal/shader.ts` | Cada píxel averigua qué punto de la sala es y en qué losa está. Si la losa ha cedido, enseña lo que hay un poco más allá en esa superficie. Después, cuatro tonos con trama |

- La trama y la estela están fijas a la sala: no resbalan al mover la vista ni persiguen a Vera. Cada trozo se queda donde cayó y se apaga cuando le toca; su cuerpo solo se deshace en el borde de la espalda.
- La sombra de Vera se queda en la sala aunque a ella se la pinte aparte. Recibe las luces de la sala y lo que el suelo y las paredes le devuelven (`bounce`), y en lo oscuro se apaga hasta quedar en un contorno fino. Como sombra toma menos luz.
- `vera.glb`: Universal Base Characters y Universal Animation Library, de Quaternius, CC0. El mono y las botas son provisionales: su propio cuerpo, algo más grueso.
- Al correr usa un trote propio, entre el andar y el `Jog` de la biblioteca: ese está hecho para 6,5 m/s y a nuestra velocidad parecía dar saltos. Lo hace `C:/COMPARTIDO/lab-models/signal.mjs`.
- Arranque, frenada e inclinación son del motor (`ground.momentum`).
- La medida en pantalla es donde empieza (`z = 0`). Hacia el fondo mengua y hacia delante crece.

Prueba: `npm run smoke:signal`.
