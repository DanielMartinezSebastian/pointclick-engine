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

- [x] **1. Coche a 14°** — pack v2 (render del rig) entregado e integrado por Claude como sprite provisional (abajo).
- [ ] **1b. Repintado del coche v2 (ahora lo más importante de la ciudad).** El render del rig funciona (ángulo,
  escala, giro y apoyo perfectos) pero es low-poly liso: sin contorno ni píxel, desentona con las fachadas. Pintar a
  mano **encima** de `raw/city-car-2d-pack/v2/` y entregarlo como `v3/` con **el mismo `car-2d.json`**:
  - Mismo lienzo (celda 400×224, ancla [200,208], apoyo y=208), misma silueta y ruedas en el mismo sitio: así las
    máscaras de luces y las elipses de llanta siguen valiendo sin regenerarlas. Nada de image_gen sobre la hoja entera
    (`style-candidate-v1` movió lienzo, contornos y ruedas): si usas un modelo, celda a celda y re-registrando contra
    el render (alfa y ancla) antes de guardar, y comprobando con `verify-pack.mjs` que el registro se mantiene.
  - Acabado como `car-turnaround-v2.png` / `style-candidate-v1.png`: contorno oscuro de 1–2 px, sombreado por bandas,
    cristales con reflejo, molduras, tiradores, matrícula sin texto. Faros crema y pilotos rojos, **sin brillo**.
  - Prioridad: E (perfil derecho), los 7 pasos del giro y N/S; luego el resto de las 16.
  - Corrige de paso la máscara `directions-lights.png`: en la celda ENE hay píxeles blancos sueltos en el lateral
    (x≈1525–1560, y≈100–120 del atlas) que no son lente.
- [x] **2. Máscara de luces del coche** — llegó con el pack v2; Claude ya saca de ella las lentes.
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
- [ ] **12. Limpieza**: avisos de `npm run lint` en tus scripts: `generated/city-car-motion.mjs` (`spinNode`,
  `steerNode`, línea ~206) y `raw/city-car-2d-pack/v2/render-pack.mjs` (`baseline`, línea 40).

## Integrado por Claude

- 2026-12-24 — Pack v2 del coche (render del rig) en la cinemática: 16 direcciones + giro de 7 pasos tal cual
  (`city-cinematic-car.mjs`, sin reescalar: 72 px/m), lentes sacadas de la máscara de luces. Probado en los tres
  planos y en mitad del giro. Cuando llegue el v3 repintado basta con cambiar `pack` a `v3` y regenerar.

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
