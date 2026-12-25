# Estado y capacidades del proyecto

Auditoría del 25 de diciembre de 2026 sobre el commit `5c163bb8527eaef2b570ca1a1fbfcc5719aba2eb`.
La rama `release/0.7.0-docs` prepara core y renderer **0.7.0**. Este número identifica una
versión local preparada; no acredita publicación en npm ni actualización del sitio desplegado.
En `main` los manifests de los paquetes conservan **0.6.0**: solo se ha integrado la documentación.
Los cambios de versión, dependencia y lockfile siguen en `release/0.7.0-docs`.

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
- `packages/engine-renderer-r3f`: representación e interacción mediante React/Three/R3F/Rapier.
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
- El core usa bindings de Zustand que importan React. La instalación mínima externa sin React
  falla al cargar esas bindings; la agnosticidad de ejecución todavía necesita esa corrección.
- El build actual usa resolución de módulos de bundler. La importación ESM directa desde Node
  falla con `ERR_UNSUPPORTED_DIR_IMPORT`; debe resolverse o delimitarse antes de publicar.

## Continuidad sin interferir con Claude

La auditoría y los cambios de documentación/versiones se preparan en
`C:/COMPARTIDO/pointclick-engine-release-0.7`, rama `release/0.7.0-docs`.
No se han incorporado los archivos sin commit ni los recursos nuevos de la sesión de Claude.
El checkout principal y su servidor permanecen fuera del trabajo de esta actualización.
Al integrar, revisar el diff contra el HEAD más reciente y preservar los avances posteriores.
Los antiguos handoffs son registros históricos: este inventario resume el snapshot auditado,
no reemplaza el registro vivo de Claude ni marca como terminados sus bloques pendientes.
