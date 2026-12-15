# Sala de máquinas — panel trasero y cables

Generados el 2026-12-15 mediante la skill imagegen, modo integrado, una llamada por asset,
con transparencia activada. Referencia única de estilo: David idle, inspeccionado previamente.
Sin personaje en los resultados; el fondo de la sala se consultó para componerlos, no se adjuntó.
Prompts completos: [prompts.md](prompts.md).

| Archivo | Dimensiones | Fuente de trabajo |
|---|---|---|
| `control-panel-back-v1.png` | 1024×1536, RGBA | `assets-src/generated/raw/engine-foreground-panel/v1.png` |
| `cable-coils-v1.png` | 2172×724, RGBA | `assets-src/generated/raw/engine-foreground-cables/v1.png` |

Alfa original conservado, sin recortar, redimensionar ni retocar. Los originales se guardan
en raw (ignorado por Git) y las copias servidas están aquí. Sin sustituir el fondo existente.

El panel muestra módulos por detrás, bornes, placas, conectores y cables sobre un bastidor
de metal abierto, sin plancha trasera opaca. Los huecos tienen alfa cero para ver a David.
El segundo grupo son bobinas con conectores y cables oscuros, cian, burdeos y cobre.

Montaje: `/lab/foreground?scene=adv-engine`, modelo `lab-content/foreground/engine.ts`.

- Panel: `rect: [0, 0.5, 0.2, 0.5]`, lateral izquierdo.
- Cables: `rect: [0.82, 0.89, 0.2, 0.11]`, borde inferior derecho.

La consola y la trampilla HEAP quedan fuera de las áreas cubiertas. Son dos planos visuales
con alfa, sin `baseZ`, siempre por delante del personaje y con controles independientes.
No añaden colisiones ni interacciones. Se mantienen en el laboratorio hasta integrar la escena.

SHA-256:

- Panel: `03b655512d0cdde0227c2e59c10a6fb06e489f24b15049286fe3c429e1287403`.
- Cables: `412ed0f75a3a6f8c0f66167711ac2403aa3480531f026a283b5622373ea4effd`.
