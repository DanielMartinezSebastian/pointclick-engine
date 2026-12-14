# Laboratorio de iluminación y enfoque

Arranca `npm run dev` desde la raíz y abre <http://localhost:3000/lab/lighting>.
Desde un teléfono conectado a la misma red Tailscale: <http://100.105.191.78:3000/lab/lighting>.

La ruta utiliza `GameViewportView` del renderer, su linterna y su foco por capas. Reutiliza los
fondos, suelos, muros, personajes animados, NPCs, ítems y recortes de las cinco escenas de la
aventura. Se han retirado los guiones y las salidas de estas copias de laboratorio.

- Clic/toque en el suelo o WASD/flechas para caminar. Los botones de dirección dan un paso corto.
- Ambiente, lámpara fija e intensidad, alcance, apertura, borde y color de la linterna.
- Tipo y carácter de cada luz (ADR-0015): la lámpara puede ser puntual o de área (un panel de
  3 × 2) y la linterna, foco o puntual; las dos admiten los perfiles estable, bombilla, llama
  (vela) y LED.
- Calidad baja/media/alta; aplica los límites y muestras de desenfoque del renderer.
- Enfocar a David: fondo y recortes borrosos, personajes nítidos.
- Enfocar el fondo: fondo y recortes nítidos, personajes e ítems borrosos.
- Todo nítido y radios independientes, en píxeles de referencia a 1080p.
- Duración configurable (0–2000 ms). El cambio se ejecuta con `act.focus` del core y puede
  interrumpirse para orientar el foco hacia otro destino desde el valor actual.
- Mostrar/ocultar los recortes de la aventura. En este laboratorio se etiquetan como
  `foreground`, para probar un radio independiente. Se muestran sus variantes sin resolver puzzles.
- Comparar con el original desactiva luz y foco; al desmarcarlo vuelven los ajustes del panel.
- Restablecer devuelve los valores iniciales y a David a la posición de aparición.

El runtime no recibe un puerto de persistencia ni los adaptadores de guardado de la aventura:
no lee ni escribe partidas. El enlace de vuelta realiza una navegación completa para que
`/adventure` hidrate su propia partida y no reutilice los stores del laboratorio.

El fondo oscuro sigue calculándose: faltan las versiones oscuras pintadas y máscaras emisivas.
El renderer admite ambas, pero esta ruta todavía no las proporciona. Tampoco hay mapas de
profundidad, normales, sombras ni oclusión. Los efectos de pantalla (viñeta, grano y aberración)
no se activan en este panel. No se modifica la iluminación declarada en `/adventure`.

Con el servidor arrancado, `npm run smoke:lighting` comprueba iluminación y desenfoque sobre
píxeles reales, que una llama cambia los píxeles entre instantes (y una luz estable no), la luz de
área, transición de foco, conservación de posición, calidad, cinco escenarios,
movimiento táctil a 390 × 844 y ausencia de escrituras en localStorage. Capturas en
`.playwright-mcp/lighting/` (ignoradas por git). El contador de fps es orientativo: no sustituye
el benchmark de la fase 19 por calidad y hardware móvil.
