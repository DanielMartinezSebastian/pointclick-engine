# Fase 25: ampliar BASS por bloques jugables

> La historia se juega entera desde el 26-12-2026. Cómo se genera y cómo se comprueba: [bass-compiler-2026-12-26.md](../../_archive/handoff/bass-compiler-2026-12-26.md).

Registro vivo y contexto para el siguiente agente: [bass-full-progress.md](../../handoff/bass-full-progress.md).

Objetivo: llevar el juego completo a nuestro motor reutilizando los importadores, la UI y las
capacidades ya probadas. No rehacer `/demos/bass-ref` ni mantener una segunda implementación del motor.
Las divisiones posteriores se concretan leyendo los guiones y dependencias, no contando fondos.

| Bloque | Entrega comprobable | Estado |
|---|---|---|
| 0 | Introducción, guardias, salas 0–2 y reactivación de Joey | Implementado; revisión visual pendiente |
| 1 | Joey activo, conversación y continuación al taller 4 con sus objetos/puzles | Implementado y comprobado; revisión visual pendiente |
| 2 | Transportador, foso, horno y salida del primer sector industrial | Implementado y comprobado; revisión visual pendiente |
| 3 | Resto del nivel industrial y conexiones con las zonas siguientes | Implementado y recorrido en navegador |
| 4 | Zona comercial y residencial, incorporando Anchor/Travelco ya hechos | Implementado y recorrido en navegador |
| 5 | LINC, zonas inferiores y tramo final | Implementado y recorrido en navegador, hasta los créditos |
| 6 | Recorrido integral, guardado/carga, memoria, audio y despliegue exclusivo de BASS | Recorrido y guardado comprobados; faltan memoria, audio y despliegue |

Cada bloque debe tener:

1. Inventario de escenas, actores, recursos, objetos y guiones con su procedencia.
2. Punto de entrada y salida definidos, con dependencias de inventario/flags documentadas.
3. Implementación usando primero lo existente en las dos demos.
4. Tests de recorrido, ramas importantes y presencia de recursos.
5. Prueba funcional en navegador y documentación de lo aún no validado.
6. Commit y actualización del registro, incluso si hay que dejar trabajo a mitad por cuota.

La comparación con el original no se ejecuta hasta que el usuario la solicite. Un bloque no se
declara completo por tener fondos navegables: necesita sus objetos, actores y lógica previstos.
