# Phase 20 — Ambientación: luces con carácter, huecos y fondos vivos

**Objetivo**: aprovechar de forma recurrente la luz, las capas, la cámara y el foco para dar ambiente y sensación de exploración: luces donde el fondo las pinta, fuentes que parpadean o arden, huecos por los que se pasa y fondos que se mueven y emiten luz.
**Duración estimada**: 3–4 semanas
**Estado**: planning (2026-12-14). Diseño en [ADR-0015](../../decisions/0015-ambient-lights-and-scene-planes.md)
**Owner**: Daniel Martínez Sebastián
**Version target**: paquetes 0.8.x (aditivo)

---

## Por qué

El owner (2026-12-14): "quiero que coloques luces en zonas de iluminación según la ambientación de las fuentes de luz de los fondos… baja la iluminación de entorno para que destaquen", fuentes con parpadeo (bombillas, fuegos, velas, candiles, LED), "recortes en las puertas por las que el personaje pueda pasar… descubrir zonas ocultas", y el heap con el río de magma recortado, con desplazamiento y letras que corren e iluminan. "Ese tipo de mejora quiero ahora que tenemos cámara, huecos en paredes, iluminación y control de ambiente. Y aprovecharlo mejor de forma recurrente."

## Resultado esperado

- Las cinco escenas de `/adventure` con ambiente bajo y luces en sus fuentes pintadas, cada una con su perfil.
- El motor admite perfiles `bulb`, `flame` y `led` y luces de área, con fórmulas puras documentadas.
- Al menos un hueco jugable por el que David pasa y queda enmarcado (la puerta de la habitación o la mina), y una zona que solo se ve a través de un hueco.
- El heap con el río de magma como capa viva: desplazamiento, letras hexadecimales que lo recorren y luz que llega a David.
- Smokes y capturas de cada escena; fps medidos en `low` y `medium`.

## Luces que pinta cada fondo (inventario de partida)

| Escena | Fuentes pintadas | Perfil propuesto |
|---|---|---|
| adv-room | Lámpara del escritorio, monitor con el log rojo, ventana con atardecer | `bulb` cálida, `led`/área roja, área cálida tenue |
| adv-town | Farolas de las casas, farol junto a la mina y a la casa de David, sol poniente | `flame` (faroles), área cálida baja (sol) |
| adv-backlog | Bombilla colgante del centro | `bulb` con parpadeo marcado |
| adv-engine | Dos apliques, pantalla de la consola, tuberías con datos, interfono | `bulb`, área `led` roja/verde (según el estado), `led` cian |
| adv-heap | Río de magma, chorro de `malloc()`, lámpara flotante | luces emitidas por la capa viva, `flame` naranja, `bulb` |

## Decisiones del owner

1. **Luz en la aventura ya**: activar `lighting` en las cinco escenas de `/adventure` *(recomendado: es lo que pides)*, o probar antes en `/lab/lighting`.
2. **Arte de luz**: versión oscura pintada y máscara emisiva por fondo con Codex *(recomendado: es lo que da calidad)*, o empezar oscureciendo por cálculo y pintar después.
3. **Cámara**: seguimiento suave y limitado del jugador para que el parallax se note *(recomendado)*, o cámara fija con parallax solo en encuadres preparados.
4. **Reparto**: motor (perfiles, área, planos) a sonnet; arte (oscuros, emisivos, recortes, fondo del magma) a Codex; colocación y calibración de luces y huecos, opus con los laboratorios.

## Más adelante (anotado, fuera de esta fase)

- Niebla entre capas y por niveles de distancia (shader).
- Lens flare de la linterna hacia la cámara y de soles pintados, con un plano delante (un árbol) que lo tamice.
- Neones como formas y materiales emisivos (tubos, letreros).

## Tareas

Ver [tracking.md](tracking.md). Empieza cuando la 18.13 (escala por escena) esté commiteada: comparte archivos con los planos.
