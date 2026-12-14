# Laboratorio de iluminación

Arranca `npm run dev` desde la raíz y abre <http://localhost:3000/lab/lighting>.

- Cinco fondos actuales de la aventura; selector de escena en el panel.
- Clic o toque en el suelo para mover a David. En teclado, enfoca la escena y usa WASD o flechas.
- La linterna sigue su orientación; los botones de dirección permiten girarla sin caminar.
- Ajustes de ambiente, lámpara fija, encendido, intensidad, alcance, apertura, borde y color.
- Comparación con el fondo original, contador de fps y restablecimiento de parámetros y posición.

Es una prueba visual R3F independiente del runtime de la aventura. No lee ni escribe partidas.
El shader reproduce la fórmula de caída y cono de `evaluateLight`; el tinte de David se calcula
con esa función del core en sus pies. Las posiciones viven en un plano de imagen de 16 × 9,
con norte hacia arriba, sin proyección de la geometría del juego ni colisiones.
David usa un frame estático por orientación.

La oscuridad se calcula a partir del fondo original. No hay todavía capas oscuras pintadas,
máscaras emisivas, profundidad, oclusión, sombras ni efectos de cámara. Esta ruta es un primer
banco de pruebas y no completa las tareas 19.02–19.06 ni activa iluminación en `/adventure`.

Con el servidor arrancado, `npm run smoke:lighting` verifica cambios reales en los píxeles al
encender las luces, orientación, movimiento, cinco fondos y uso táctil a 390 × 844. Capturas en
`.playwright-mcp/lighting/` (ignoradas por git). El contador de fps es orientativo, sin benchmark
de calidad ni mediciones de hardware móvil.
