# Heap — rocas delanteras

Fuente de las rocas: `/assets/adventure/background/bg-heap.jpg` (1920×1080), sin modificar.
Las dos esquinas se recortan en el renderer con las máscaras UV de
`lab-content/foreground/heap.ts`. No se redibujan: se conserva también la cara de damero
magenta/negro de la roca izquierda, tal como aparece en el original.

`clean-v1.png` reconstruye el suelo bajo los grupos para evitar duplicados al separarlos.
Se generó el 2026-12-15 mediante la skill imagegen, modo integrado, una edición opaca cuyo
único objetivo/referencia fue el fondo original, inspeccionado previamente.
Prompt exacto: [prompt-clean-v1.md](prompt-clean-v1.md).

El generador entregó 1672×941 en lugar de los 1920×1080 solicitados. Se conserva la salida
nativa sin redimensionar, usando el mismo encuadre completo con UV normalizadas. Solo se
emplea bajo las máscaras y su margen: el resto de la escena mantiene el fondo original.
Copia de trabajo: `assets-src/generated/raw/heap-foreground-clean/v1.png` (raw ignorado por Git).

El montaje tiene dos planos del suelo (profundidad negativa casi nula, máscara ampliada 8 px)
y dos de roca (cobertura 2 px para antialias). Las rocas no tienen `baseZ` y su profundidad
se mantiene positiva incluso con cámara fija o parallax a cero: siempre quedan delante de David.
Cada grupo se puede mostrar/ocultar por separado. La geometría de la aventura no se modifica;
el laboratorio permite pasar tras las rocas para comparar la oclusión.

Vista de trabajo: `/lab/foreground?scene=adv-heap`.

SHA-256:

- Fondo original: `bf91507d72bb8054be8c53012c9e37501ff10f7b395c5ccec71beaff4fa74e1d`.
- Suelo limpio: `df92c51f9894bbc32aa510559d9eef3e56bf4a3557628447c208b75ad357a33f`.
