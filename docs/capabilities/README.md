# Estado y capacidades del proyecto

Auditoría del 25 de diciembre de 2026, actualizada el 26 al cerrar la demo de BASS.
Core y renderer están en **0.7.0** en `main`. Ese número identifica una versión local preparada;
no acredita publicación en npm ni actualización del sitio desplegado.

## Qué está implementado

| Área | Entrega disponible | Detalle |
|---|---|---|
| Core | Runtime, comandos/eventos, inventario, narrativa, geometría, persistencia y puertos | [Inventario del core](core.md) |
| Renderer | Viewport jugable R3F, personajes, interacción, capas, iluminación, cámara y audio | [Inventario del renderer](renderer.md) |
| Demo y herramientas | Aventuras, laboratorios, editor y adaptación progresiva de BASS | [Estado de la demo](demo.md) |
| API de autoría reciente | NPCs, carriles de guiones, bucles, pausas, animación y música por estado | [Guía práctica](../authoring/13-runtime-scripts-and-npcs.md) |
| Preparación de publicación | Versiones coordinadas, notas, migración y resultados de validación | [Candidato 0.7.0](../releases/0.7.0.md) |

El proyecto ya permite construir aventuras 2D/2.5D con puzles, conversaciones, compañeros,
animación y composición visual. La demo integra esas capacidades y sirve para probarlas.
El código específico de BASS y sus importadores no forman parte del contrato de la librería.

## Arquitectura y distribución

- `packages/engine-core`: tipos, estado Zustand, algoritmos y ejecución de la aventura; sin código
  de DOM, Next, Three o R3F. Los puertos permiten sustituir reloj, audio, entrada y plataforma.
- `packages/engine-renderer-r3f`: representación e interacción mediante React/Three/R3F (y Rapier, si el juego lo pide).
- `apps/web-demo`: aplicación Next, contenido, interfaz, adaptadores web concretos y herramientas.
- `docs`: contrato, autoría, decisiones, seguimiento histórico y documentación de actualización.

Los paquetes se versionan juntos durante 0.x. La demo sigue siendo privada, con versión local
0.1.0; su publicación queda aplazada por decisión del usuario. Los recursos de juegos no se
incluyen automáticamente en los paquetes npm.

## Qué significa «implementado»

Las páginas de capacidades describen código presente y enlazan sus puntos de entrada y pruebas.
Un test unitario verifica una regla concreta; un smoke verifica un recorrido; ninguno certifica
por sí solo que toda una aventura sea fiel al original o se pueda terminar en todas sus ramas.
Los resultados ejecutados para esta actualización están en [la ficha de versión](../releases/0.7.0.md).
Los registros anteriores conservan sus propios resultados y fechas.

## Límites y trabajo abierto

- BASS sigue en desarrollo activo por Claude. Hay contenido importado y compilado cuyo recorrido
  integral, ramas, guardado/carga y fidelidad todavía necesitan validación.
- La comparación visual con el original y la publicación de la demo están aplazadas.
- Multijugador es una propuesta de arquitectura, no una capacidad implementada del runtime.
- `LayeredScene` es un compositor experimental independiente; no sustituye al viewport jugable.
- El guardado almacena estado de aventura. No serializa promesas, temporizadores ni todas las
  ejecuciones de guiones: el host debe reconstruir las rutinas que necesite.
- El core no depende de React: sus stores usan `zustand/vanilla`. Para usarlos como hooks hace falta un
  renderer que registre el suyo con `setStoreHook`; el de R3F lo hace al importarse.
- Los dos paquetes se pueden importar con bundler y desde Node (ESM). Comprobado en Node 24.
