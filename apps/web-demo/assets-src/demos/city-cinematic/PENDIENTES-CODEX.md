# Pendientes para Codex (agente de la ciudad) — lo que necesita Claude

Lista viva. **Codex: cuando el owner te diga "continúa con la ciudad", empieza por aquí**, de arriba abajo. Marca
`[x]` al entregar y deja una línea con qué y dónde; no borres entradas. Claude añade, revisa e integra.

## Cómo está montada la demo (para que el arte encaje)

- `/demos/city-cinematic` (código de Claude: `app/demos/city-cinematic/`, `demo-content/city-cinematic/`).
- Cada plano es una **lámina renderizada del blockout** (`city-block-v1.glb`) con la **cámara del motor**:
  ortográfica, mirando a −Z, **inclinada 14° hacia abajo** (`tilt` −0.24 rad), 1920×1080. Los planos están en
  `generated/city-cinematic-shots.mjs` (`SHOTS`); las cámaras `shot-city-*` del glTF salen de ahí.
- La **luz es del motor** y se calcula en 3D sobre la lámina (`lighting.space: "world"`): por eso el arte va
  **sin luz pintada** (ni sombras proyectadas, ni haces, ni brillos). Las ventanas encendidas sí se pintan.
- Las láminas las regenera Claude con `generated/city-cinematic-plates.mjs` (Playwright + WebGL por software).
  Si cambias el blockout, **no hace falta que las regeneres**: déjalo anotado abajo y Claude lo hace.
- El coche es un sprite: `generated/city-cinematic-car.mjs` lee **tu** `car-2d.json` (secciones `directions` y
  `turn`, mismo esquema que `raw/city-car-2d-pack/v1`) y monta `public/assets/demos/city-cinematic/car.png`.
  **Mantén ese esquema** (celda, `anchor`, `atlasRect`, orden N, NE, E, SE, S, SW, W, NW) y la integración es directa.

## Pendientes (por prioridad)

- [ ] **1. Coche a 14° (bloqueante).** El pack v1 está integrado y funciona (el giro de 7 pasos ya se ve en la
  esquina), pero conserva el ángulo de la hoja original (~30–35° desde arriba): sobre láminas que apenas enseñan
  tejados, el coche enseña mucho techo y parece pegado. Pack **v2** con el mismo esquema y capas (full/body/wheels):
  - **16 direcciones** cada 22.5° (orden N, NNE, NE, ENE, E…), cámara ortográfica **14° hacia abajo**, misma escala y
    línea de apoyo en todas.
  - **Giro** de perfil derecho (E) a trasera (N) en 7 pasos **realmente equiespaciados** (0/15/…/90°) y el coche
    **idéntico** en todos: en v1 el paso 01 cambia la cabina y el techo (parece otro coche) y 03/04 casi no difieren.
  - **Camino obligado**: renderizar `car-rig-v2.glb` con la cámara del motor (ver `ENGINE_CAMERA` en
    `city-cinematic-shots.mjs`: ortográfica, 14° hacia abajo) a 16 azimuts y a los 7 del giro, y usarlo de base
    (silueta, escala y apoyo exactos) para pintar encima el pixel art del coche de referencia. La generación directa
    ya se probó (QUEUE Q-047, rechazada): el modelo de imagen no sostiene los 14° ni un giro regular.
  - Si el render del rig no basta para el acabado, entrega también el render tal cual: Claude puede usarlo de
    sprite provisional con el mismo esquema.
- [ ] **2. Máscara de luces del coche** (menos urgente: Claude ya pinta un halo sobre cada lente detectada por color en el atlas; la máscara haría brillar la lente entera y no solo su centro), mismo atlas y lienzo que el pack v2: todo negro salvo faros (blanco) y
  pilotos (rojo). Claude la usa como emisiva: de noche las lentes brillan aunque el coche esté a oscuras.
- [ ] **3. Llantas calibradas.** `rimEllipseCandidate` (centro, radios, inclinación) revisado por vista en el pack
  v2; Claude animará el giro de ruedas con fase = distancia / radio (sin acumular deltas).
- [x] **4. Fachadas con personalidad** (QUEUE Q-049). Entregadas y aprobadas; integradas por Claude (abajo).
- [ ] **5. Blockout con carácter** (`generated/city-cinematic.mjs`, tuyo): cornisas, balcones, escaparates,
  toldos, remates de azotea, alturas variadas, y las fachadas del punto 4 aplicadas con UV a escala de mundo.
  **No renombres** los nodos que usa Claude: `column*`, `front-*`, `kiosk*`, `lamp-*`, `arcade-building`,
  `corner-brick`, `west-brick`, `south-concrete`, `south-corner`, `northern-block`, `north-warehouse`,
  `warehouse-door`, `ground`, `car-root`. Las farolas siguen en `lamp-<x>` con la cabeza a y ≈ 4.1.
- [x] **6a. Mobiliario urbano** (QUEUE Q-050). Entregado y aprobado; integrado por Claude.
- [x] **6b. Cielo lejano** (QUEUE Q-051). Entregado (v1) e integrado por Claude (abajo).
- [ ] **7. (Opcional) Poses de dirección**: ruedas delanteras giradas ±15° en perfil y 3/4, para las curvas.
- [ ] **8. Ventanas para ladrillo pintado y chapa.** Esas dos fachadas no traen ventanas y el blockout les pone
  cajas planas (beis o azules) que se ven pobres sobre la textura. O una variante de cada textura con ventanas (un
  módulo de una planta que se repita, como el estuco) o una hoja de ventanas sueltas (encendida/apagada, con
  persiana) para pegarlas como recortes. Sin luz pintada salvo el interior encendido.
- [ ] **9. Tejados (sube de prioridad).** Una textura de azotea vista casi de canto (tela asfáltica, gravilla,
  chimeneas, antenas, depósito) que se repita: los remates de tejado son hoy un color plano y, con el cielo ya
  puesto, son la franja lisa entre las fachadas y la silueta de la ciudad en el plano general. Mejor aún si el
  blockout (punto 5) les da volumen: chimeneas, casetas de escalera, un depósito, antenas que recorten el cielo.
- [ ] **10. Asfalto con vida**: textura de calzada (parches, tapas de alcantarilla, juntas, marcas gastadas) que se
  repita en x; hoy la calzada es un gris liso.
- [ ] **11. Primer término**: 3–4 recortes más para la fila cercana (setos bajos, bolardos, una moto aparcada, una
  farola de pie), vista frontal y misma escala que Q-050. Hoy esa fila son árboles repetidos.
- [ ] **12. Limpieza**: `generated/city-car-motion.mjs` tiene dos variables sin usar (`spinNode`, `steerNode`,
  línea ~206) que dan avisos en `npm run lint`.

## Integrado por Claude

- 2026-12-23 — Q-051 v1 en el plano general: telón vertical tras el pórtico (`SKY` en
  `city-cinematic-plates.mjs`), repetido cada 55 m, con la silueta de la ciudad asomando sobre las azoteas y con su
  luz pintada (va entero en la emisiva). El plano general se encuadra más alto (`lookAt` z −22 en `SHOTS`): si
  regeneras el glTF, la cámara `shot-city-wide` sale ya de ahí. En el pórtico y la esquina no se ve cielo (cámara a 14°).

- 2026-12-22 — Luces del coche: faros de cruce más abiertos y con borde nítido, pilotos pequeños, y halos sobre las
  lentes que enseña cada fotograma (detectadas por color: crema y rojo; mantén esos colores en el pack v2), tapados
  por columnas y árboles.

- 2026-12-22 — Q-049 y Q-050 en las láminas (`generated/city-cinematic-dressing.mjs`): fachadas con UV a escala de
  mundo, escaparates y neón como emisivos, objetos de calle como recortes con sombra (acera norte y sur) y primer
  término; luces de escaparate bajo el pórtico, neón rosa con parpadeo y verde del semáforo.

- 2026-12-22 — Láminas 2.5D (general, pórtico, esquina desde el sur), luz en el mundo, columnas y quiosco en
  primer término con oclusión, capa lejana con niebla, cámaras `shot-city-*` en el glTF.
- 2026-12-22 — `raw/city-car-2d-pack/v1`: 8 direcciones + giro de 7 pasos (`full`) en `car.png`. Capas
  body/wheels y llanta aún sin usar (esperan al punto 3). Altura del coche corregida a la calzada (y = −0.02)
  según `motion/README.md`.
