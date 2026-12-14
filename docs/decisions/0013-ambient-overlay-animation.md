# ADR-0013: Estados recortados y animación ambiental de overlays

Status: accepted — el owner autorizó la integración de estados de cama/mina/portón,
un goteo animado y un monitor con parpadeo suave el 2026-12-14.

Se amplía SceneOverlay de forma opcional con rect normalizado (origen superior
izquierdo), animation (frames y fps en bucle) y pulse (min/max de opacidad y periodo).
Core declara y valida datos. R3F precarga, coloca recortes y actualiza texturas/
uniformes con su reloj de frame, sin timers ni setState por tick.

Las capas sin estos campos conservan la semántica de ADR-0011. Las regiones se
iluminan en coordenadas del fondo, no como una pantalla completa nueva. Los efectos
no interceptan clicks ni cambian puzzles. El movimiento reducido selecciona image
y opacidad media; la pestaña oculta pausa el reloj. Los clips de una sola ejecución,
atlas y triggers narrativos quedan fuera de esta primera implementación.

La demo usa flags existentes: semicolon.found, backlog.open, glitch.fixed y
leak.fixed. El cubo sustituye al goteo al resolver la fuga. El pulso del monitor no
cambia sus errores ni el estado de la palanca. Se exportan recortes y cuatro
variantes temporales de los píxeles de lava originales con un script reproducible;
no se regeneran ni alternan fondos completos en cada frame.

Un cambio aditivo del contrato público requiere versión menor al publicar.
