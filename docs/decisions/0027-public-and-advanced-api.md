# 0027-public-and-advanced-api

**Status**: accepted
**Date**: 2026-12-28

## Context

El core exportaba 304 valores y el renderer 145. Un tercio no lo usaba nadie de fuera, y quien empezaba no podía saber cuáles son para
escribir un juego. Congelar eso en la 1.0 obligaría a mantenerlo entero. El owner aceptó romper la API antes de la 1.0.

## Decision

Tres círculos por paquete:

1. **Pública**, la raíz del paquete: 65 nombres en el core y 51 en el renderer. Estable.
2. **Avanzada**, `/advanced`: 159 y 94. Para escribir un renderer, un editor o un port. Puede cambiar en una versión menor.
3. **Interna**: no se exporta.

Los **tipos** salen todos de la raíz: no pesan, y repartirlos solo daría trabajo. Cada nombre tiene una sola puerta; una prueba en cada paquete
(`publicApi.test.ts`) guarda la lista. Se quitan las entradas por carpeta (`/state`, `/types`, `/ports`, `/commands`, `/events`, `/adapters`,
`/components`), que eran otra forma de llegar a lo mismo, y `DavidSprite` con los `DAVE_*`, obsoletos desde la 0.5.

## Consequences

- ✅ 116 nombres que mantener, por debajo de los 150 previstos.
- ✅ Quien usa `/advanced` sabe que se expone a cambios.
- ❌ Rompe importaciones. La [guía](../releases/migration-0.9.md) dice dónde está cada cosa; TypeScript señala todas las que faltan.
- Diez nombres de `/advanced` siguen saliendo también por la raíz, marcados como provisionales, mientras la demo de cinemática urbana los importe de ahí.
- El renderer usa mucho de `/advanced` del core: los dos paquetes se publican con la misma versión.

## Alternatives considered

- **Marcar lo avanzado con `@internal`**: nadie lo lee, y sigue saliendo al autocompletar.
- **Dejar los nombres viejos como obsoletos una versión**: npm va por la 0.4.0 y casi nadie depende de ellos.
