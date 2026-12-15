# Task 20.18 — El resto de vistas al exterior y lo lejano, por capas

**Modelo**: sonnet, revisado por opus | **Blocks**: 10 | **Blocked by**: 17, Q-036..Q-040 aprobados

**Archivos permitidos**: los de la 20.16.

## 🎯 Objetivo

[ADR-0016](../../../decisions/0016-layered-views-and-atmosphere.md): tras las ventanas de la habitación (20.16), todas las demás vistas al exterior y lo lejano, con el exterior común (cielo de día y de noche, montañas, horizonte y sus emisivas) y el grupo `"exterior"`.

| Escena | Vista | Capas |
|---|---|---|
| adv-engine | La puerta de la izquierda, al pueblo | Placa `engine-door-plate` recortada; detrás, el pueblo (recorte de `bg-town`), montañas y cielo |
| adv-town | Cielo, sol, montañas y bosque lejano | Placa `town-sky-plate` recortada como fondo cercano; detrás, horizonte, montañas y cielo |
| adv-heap | La vista del río (plano trasero de la 20.09) | Niebla o calima entre la vista y la placa (grupo propio), sin capas nuevas |
| adv-mine | El fondo del túnel (brillo violeta) | Solo nota: con un mapa de profundidad (20.15) y niebla oscura ganaría mucho; propón cómo y lo decide el owner |

## 📝 Instructions

1. Recortes reproducibles (`assets-src/generated/`) de las placas, como en la 20.16.
2. **Seguimiento de cámara** suave en la sala de máquinas y en el pueblo, para que se note el parallax. Si rompe la composición (David sale del encuadre, se ven bordes), déjalo sin seguimiento y dilo en el informe: la vista conserva los efectos.
3. Atmósfera por escena (de partida, con el aspecto actual): atardecer limpio en todas. Deja preparada, sin activar, una entrada de noche y otra de niebla por escena, para que el owner las pruebe con `/lab/exterior` (C-013).
4. Las luces de fuera (faroles del pueblo vistos por la puerta, sol) con `groups: ["exterior"]` donde corresponda, sin pasar de 4 luces por escena en calidad media.
5. Capturas antes y después de cada vista, con la cámara en sus extremos.

## ✅ Success Criteria

- [ ] Validación de nivel 1: `smoke-adventure` (y `smoke:adventure-mobile` si cambia el encuadre). Resultado literal.
- [ ] Capturas de las cuatro escenas; nota de la mina.

## On Complete

Informe a opus (`pointclick`). Sin commit.
