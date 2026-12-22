# ADR-0016: Vistas al exterior por capas y atmósfera entre ellas

**Status**: accepted (dirección del owner del 2026-12-15; detalles en este ADR)
**Date**: 2026-12-15

## Context

El owner (2026-12-15): «toda puerta al exterior y las cosas lejanas deben tener vista por capas, entre las que se puedan aplicar efectos: simular que fuera hay niebla, que es de noche o que hay iluminaciones fuera».

Hoy las vistas lejanas están pintadas en el fondo (ventanas de la habitación, la puerta de la sala de máquinas que da al pueblo, el cielo y las montañas del pueblo) o son un solo plano (pasillo, vista del heap). No se les puede poner niebla, ni hacer de noche fuera sin oscurecer dentro, ni encender luces solo en el exterior. El ADR-0015 dejó la niebla para más adelante.

## Decision

1. **Un exterior común en capas** que reutilizan todas las vistas: cielo (atardecer y noche), montañas lejanas y horizonte (pinos y tejados del pueblo), cada capa con su máscara emisiva (sol, ventanas encendidas). Cada vista es un hueco (`mask` de un plano de detrás) con esas capas a distintas profundidades. Las puertas que dan a un sitio concreto (la sala de máquinas al pueblo) usan además una placa de ese sitio recortada.
2. **Grupos de planos**: `ScenePlane.group?: string` (p. ej. `"exterior"`). Los efectos y las luces pueden limitarse a un grupo.
3. **Atmósfera por grupo** (`SceneAtmosphere`, en la escena, con `when` para cambiarla con el estado):
   - **Niebla por distancia**: color y densidad; cada plano del grupo se mezcla con el color de la niebla según su `depth` (más lejos, más niebla). Opcionalmente, bandas de niebla vivas entre capas (plano `living` de flujo, ADR-0015).
   - **Hora del día**: tinte, exposición y saturación del grupo, y fundido entre variantes de una capa (`image` de día y `nightImage`), para hacer de noche fuera sin tocar el interior.
   - **Emisivas del exterior** que se encienden con la atmósfera (ventanas del pueblo de noche).
   Fórmulas puras en el core (cuánta niebla a una profundidad, mezcla del tinte), como `planeParallaxShift`.
4. **Luces por grupo**: `SceneLight.groups?: string[]`. Una farola de fuera ilumina solo el exterior; la lámpara de la habitación, solo el interior.
5. **Seguimiento de cámara** donde haya vista al exterior y hoy no lo hay (sala de máquinas, pueblo), suave, para que el parallax se note. Solo si no rompe la composición; si la rompe, se deja sin seguimiento y la vista conserva sus efectos.
6. **Laboratorio primero**: `/lab/exterior` para afinar niebla, noche y luces sobre las capas reales, con exportación como en `/lab/scene-tuner`.

## Consequences

- Arte nuevo: cielo de noche, montañas, emisivas del exterior y placas recortadas de cada vista (cola de imágenes, Q-032 en adelante). El resto de cada escena no cambia.
- El shader de los planos gana un paso de atmósfera (variante por `define`, sin coste donde no se use).
- El pueblo, que es exterior, puede pasar su cielo y sus montañas a capas para tener niebla y noche reales.
- Se mantiene el límite de 4 luces en calidad media por escena; las luces de grupo cuentan igual.
  _Revisado (fase 20): los límites pasan a 8/10/12 (baja/media/alta), con al menos 6 luces de escena más la linterna en cualquier calidad._

## Notas de implementación (20.17)

- Niebla lineal con la distancia (`fogAmount`): 0 hasta `near`, `density` desde `far`. Con `depthMap`, por píxel.
- Sin `nightImage`, la noche multiplica por `NIGHT_FALLBACK` (oscurece y enfría). Lo emisivo no cambia de noche.
- Luces por grupo con una máscara de bits por luz (`lightGroupMask`) y un bit por capa (`groupBit`): el bit 1 es el interior (fondo, planos sin grupo y sprites). Los sprites cuentan como interior; `evaluateLight` ignora las luces que no llegan al fondo.
- El fundido entre entradas es exponencial (constante 0.33 s; al 95 % en ~1 s), en el renderer.
