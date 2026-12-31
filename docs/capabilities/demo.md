# Estado de la demo y herramientas

Snapshot de código confirmado: `5c163bb8`, 25-12-2026. La sesión de Claude continúa en el
checkout principal. Esta página describe lo ya presente en ese commit; sus cambios sin commit
y cualquier avance posterior necesitan revisión al integrar. La publicación de la demo está aplazada.

## Aplicación y ejemplos disponibles

| Ruta local | Qué demuestra |
|---|---|
| `/` | Escena clásica, movimiento, inventario e interacción |
| `/example-minimal` | Host mínimo que consume exclusivamente los paquetes |
| `/example-bridge` | Comunicación bidireccional entre aplicación y juego |
| `/adventure` | Aventura de autoría propia: habitaciones conectadas, puzles, diálogos, objetos y linterna |
| `/debug` | Instrumentación de desarrollo; requiere habilitar debug |
| `/editor` | Hacer una aventura desde una sala vacía; en otras rutas, `?editor` lo abre sobre el juego |
| `/demos` | Índice de demostraciones |
| `/demos/observatory` | Miniaventura de observatorio con puzles y conversación |
| `/demos/night-forest` | Bosque/castillo con capas, parallax, niebla, luciérnagas e iluminación |
| `/demos/city-cinematic` | Coche con direcciones, ruta, cámara del motor, faros y sombras |
| `/demos/bass-ref` | Referencia de BASS para validar interacción y capacidades del motor |
| `/demos/bass-opening` | Introducción y comienzo hasta reactivar a Joey |
| `/demos/bass` | *Beneath a Steel Sky* entero, de la introducción a los créditos |

Las rutas son del código local. No se afirma que la versión actualmente desplegada incluya
estos cambios. Los laboratorios conservan ejemplos específicos de planos, profundidad, luces,
normales, clima, efectos y herramientas de ajuste; ver el árbol [app](../../apps/web-demo/app).

## Editor ya implementado

Jerarquía con búsqueda, visibilidad/bloqueo, plantillas, duplicado, borrado y reordenación;
inspector por propiedad y selector de recursos; vista de juego y vistas 3D; selección múltiple,
gizmos, desplazamiento en píxeles, polígonos y máscaras; deshacer/rehacer y atajos; consola de
validación; estados de historia para previsualizar y modo Jugar.

Guarda layouts JSON de escenas y configuración compartida de la aventura en desarrollo.
Detecta modificaciones externas para no sobreescribirlas. En producción es de solo lectura.
Las condiciones, verbos y diálogos de `scenes.ts` se inspeccionan, pero su lógica no se edita
como si fuese un editor completo de guiones. Detalle: [manual del editor](../authoring/08-scene-editor.md).

## BASS: trabajo acumulado

| Tramo | Implementación presente en el snapshot |
|---|---|
| Introducción y salas 0–2 | Secuencia CD, actores, guardias, persecución, derrota/reintento y despertar de Joey |
| Taller 4 | Conversaciones, alarma, llave/bocadillo, ronda de Hobbins, torno/láser, colocación de Joey |
| Máquina y horno 3 | Reparación del transportador, foso, horno, Reich y salida |
| Pasarela 6–8 | Recorridos del transportador, Joey, montacargas, restos del helicóptero y música por estado |
| Skorl 5, planta 18 y vestíbulo 9 | Conexiones y puzles, muerte/reintento desde checkpoint, vapor y escáner |
| Fábrica 12–17 | Visita con Lamb, almacén, reactor con traje |
| Belle Vue 19–29 y Seguridad 10–11 | Pisos, tiendas, cirugía, gancho, terminal |
| Hyde Park 30–42 | Danielle, club, catedral, juicio |
| LINC 90–96 | Tres tarjetas, programas, losas, virus |
| Metro y núcleo 44–85 | Túneles, laboratorio, Ken, final y créditos |

El camino principal se ha recorrido entero sin navegador (`sky/playthrough.test.ts`) y por tramos en
Chromium. Las ramas opcionales, el sonido y la memoria no se han revisado a fondo.
Detalle: [bass-compiler-2026-12-26.md](../_archive/handoff/bass-compiler-2026-12-26.md).

Cambios de referencia para ubicar la ampliación:

- `59e92bb8`: `follow.park` reutilizable; `d93cc2ab`: prioridad de hotspots por lista.
- `32f1e4f7`: checkpoint de reintento; `2218bdfa`: música por estado.
- `96cfdb4b`, `e43a9843`, `af7e7b35`: bucles, esperas, colocación, pausa y posición de scripts.
- `cb8bccd6`: compilación de salas/puzles/personajes desde guiones originales.
- `efe83ece`: terminal de LINC y zonas originales de Joey.
- `45b48db7`: NPC interactivo con representación alternativa.
- `7bb33704`, `5c163bb8`: Bellevue/cirugía y gancho al cuartel.

## Qué pertenece al juego y qué al motor

El motor aporta escenas, condiciones, acciones, NPCs, rutas, animación, audio y cutscenes.
La demo aporta Foster/Joey y demás personajes, diálogos y puzles de BASS, interfaz de inventario,
terminal de LINC, checkpoints, recursos y adaptación de sus scripts originales.
`demo-content/bass-full/sky` normaliza datos del juego a acciones del motor: no es una VM
pública compatible de forma general con BASS, SCUMM o ScummVM.

Las herramientas persistentes de extracción están **fuera de git** en
`C:/COMPARTIDO/bass-ref-local/tools`; los datos originales se conservan en su carpeta hermana
`bass-dl`. No se regeneran textos ni audio sin esos datos. Los assets originales ignorados por
git necesitan copia local al preparar otro entorno. Consultar los avisos de licencia de assets:
la licencia MIT del motor no convierte los recursos de BASS en MIT o dominio público.

## Pendiente antes de considerar terminada y publicar la demo

1. Revisar ramas opcionales de diálogo y puzles, derrota y reintento.
2. Escuchar sonido y música de las salas nuevas.
3. Comprobar guardado/carga y reconstrucción de rutinas/NPCs en momentos importantes.
4. Revisar recursos, voces/sonidos y continuidad entre bloques; perfilar carga, memoria y tamaño
   con el contenido definitivo. No usar el tamaño de los paquetes npm como tamaño de la aventura.
5. Comparación visual con el original cuando el usuario la reactive.
6. Preparar build y despliegue de la demo por separado, con sus licencias y alcance comunicado.

Seguimiento histórico: [fase 25](../phases/phase-25-bass-full/README.md),
[registro BASS](../handoff/bass-full-progress.md). Sus tareas pendientes reflejan el momento en
que se escribieron y deben conciliarse con los commits recientes antes de continuar trabajo.
