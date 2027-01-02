export const LAB_GROUPS = ["Todos", "Iluminación", "Escena", "Herramientas", "Efectos"] as const;
export type LabGroup = typeof LAB_GROUPS[number];

export const LABS: { slug: string; title: string; group: Exclude<LabGroup, "Todos">; description: string }[] = [
  { slug: "pixel-character", title: "De 3D a píxeles", group: "Herramientas", description: "Convierte cualquier modelo 3D o imagen en pixel art exacto, con sus normales y listo para el motor. Personajes, muebles, fotos o fondos enteros." },
  { slug: "relighting", title: "Iluminación integrada", group: "Iluminación", description: "Combina la linterna de David con luces, volumen y sombras en las escenas de la aventura." },
  { slug: "volume", title: "Volumen por píxel", group: "Iluminación", description: "Compara el sprite plano con sus normales. Prueba contraluces, contornos y oclusión del halo." },
  { slug: "flashlight", title: "Linterna y destellos", group: "Iluminación", description: "Explora el haz en movimiento, los obstáculos y los destellos detrás de las siluetas." },
  { slug: "lighting", title: "Luces sobre el fondo", group: "Iluminación", description: "Ajusta fuentes, superficies oscuras y zonas emisivas sobre los fondos del juego." },
  { slug: "depth", title: "Profundidad y foco", group: "Escena", description: "Separa las capas del dormitorio y prueba parallax, desenfoque y seguimiento de cámara." },
  { slug: "planes", title: "Planos y oclusión", group: "Escena", description: "Camina entre planos con huecos y comprueba el orden de los personajes y la atmósfera." },
  { slug: "foreground", title: "Primeros planos", group: "Escena", description: "Revisa las capas cercanas de cada escenario y cómo enmarcan el movimiento de David." },
  { slug: "exterior", title: "Exteriores y ventanas", group: "Escena", description: "Compara cielos, clima y horas del día a través de las ventanas y en el exterior." },
  { slug: "monitors", title: "Monitores antiguos", group: "Escena", description: "Mete BASS o Amazon Queen en cuatro monitores de época y prueba una pantalla de tubo: curvatura, líneas y resplandor." },
  { slug: "stage-3d", title: "Escena con volumen", group: "Escena", description: "Un muelle en tres dimensiones con cámara en perspectiva, escalera, rampa, personaje de mallas y física opcional." },
  { slug: "signal", title: "Fuera de señal", group: "Efectos", description: "Un vestíbulo en tres dimensiones pintado en cuatro tonos, y una sombra que lo descompone al pasar. Prueba la estela, los tamaños y el móvil vertical." },
  { slug: "several-games", title: "Dos juegos, una página", group: "Escena", description: "Dos aventuras a la vez, cada una con su estado, su conversación y su pausa." },
  { slug: "scene-tuner", title: "Ajuste de escenas", group: "Herramientas", description: "Afina las capas oscuras y emisivas de los escenarios antes de llevarlas a la aventura." },
  { slug: "mask-editor", title: "Editor de máscaras", group: "Herramientas", description: "Dibuja y exporta recortes para separar elementos de los fondos." },
  { slug: "foreground/masks", title: "Máscaras de primer plano", group: "Herramientas", description: "Edita los recortes de la galería de primeros planos y vuelve a comprobarlos en escena." },
  { slug: "effects", title: "Efectos nuevos", group: "Efectos", description: "Lluvia, nieve, bruma, relámpagos y haces; luz en la imagen o en el mundo, y faros con halos tapados por la calle." },
  { slug: "magma", title: "Magma animado", group: "Efectos", description: "Compara variantes del río de magma, su movimiento y su emisión de luz." },
];

export { thumbnail } from "./thumbnails";
