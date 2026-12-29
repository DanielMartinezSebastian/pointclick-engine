import type { GameVec3, ScenePlane } from "@pointclick-engine/engine-core";
import { CLEAN, foregroundPlanes, ORIGINAL, SPOTS, type ForegroundSettings } from "./mine";
import { BACKLOG_SPOTS, backlogPlanes, BOXES, SHELF, SHELF_FRONT } from "./backlog";
import { CABLES, ENGINE_SPOTS, enginePlanes, PANEL_BACK } from "./engine";
import { HEAP_CLEAN, heapPlanes, HEAP_SPOTS } from "./heap";
import { CYAN_BOX, GLASS_BOX, MINE_BOX_CLEAN, MINE_CYAN_CLEAN, placeholderPlanes, TOWN_BOX, TOWN_CLEAN, TOWN_SPOTS } from "./placeholders";

type LayerPreset = {
  planes: (settings: ForegroundSettings) => ScenePlane[];
  spots: { id: string; label: string; position: GameVec3 }[];
  description: string;
  caption?: string;
  orderingNote?: string;
  groups: { key: "left" | "right" | "placeholder"; label: string }[];
  assets: { url: string; label: string }[];
};

/** Each scene brings its assets, controls and text to the same viewer, without mixing its data. */
export const LAYER_PRESETS: Record<"mine" | "backlog" | "engine" | "heap" | "town", LayerPreset> = {
  mine: {
    planes: foregroundPlanes, spots: SPOTS, groups: [{ key: "placeholder", label: "Ver cajas transparentes" }],
    caption: "Rocas y cajas separadas",
    description: "Rocas siempre en primer plano y cajas translúcidas con colisión que puedes rodear. Pasa detrás del placeholder o de la caja cian. David reduce su tamaño hacia las vigas interiores del túnel.",
    orderingNote: "Las rocas quedan delante. Las cajas se ordenan según los pies de David y conservan sus colisiones al ocultar su imagen.",
    assets: [{ url: ORIGINAL, label: "Original v2" }, { url: CLEAN, label: "Fondo limpio" }, { url: GLASS_BOX, label: "Placeholder translúcido" }, { url: CYAN_BOX, label: "Caja cian" }, { url: MINE_BOX_CLEAN, label: "Suelo bajo el placeholder" }, { url: MINE_CYAN_CLEAN, label: "Suelo bajo la caja cian" }],
  },
  backlog: {
    planes: backlogPlanes, spots: BACKLOG_SPOTS,
    description: "Cajas con libros a la izquierda y una estantería vista desde atrás, pegada al borde derecho. David se ve por sus huecos abiertos; la madera y los trastos lo ocultan. El paso central queda libre.",
    groups: [{ key: "left", label: "Cajas y libros" }, { key: "right", label: "Estantería" }],
    assets: [{ url: BOXES, label: "Cajas y libros" }, { url: SHELF, label: "Estantería trasera" }, { url: SHELF_FRONT, label: "Frontal original guardada" }],
  },
  engine: {
    planes: enginePlanes, spots: ENGINE_SPOTS,
    description: "Panel de control visto desde atrás a la izquierda, con módulos, bornes y cables sobre un bastidor abierto. Bobinas y conectores bajos en la esquina derecha. David se ve por los huecos; el centro y la trampilla HEAP quedan despejados.",
    groups: [{ key: "left", label: "Panel trasero" }, { key: "right", label: "Cables" }],
    assets: [{ url: PANEL_BACK, label: "Panel trasero" }, { url: CABLES, label: "Cables y conectores" }],
  },
  heap: {
    planes: heapPlanes, spots: HEAP_SPOTS,
    description: "Rocas de las dos esquinas recortadas del fondo original, incluida la cara de textura ausente de la izquierda. Permanecen delante de David también al caminar hacia la cámara. El suelo reconstruido queda debajo para evitar duplicados al moverlas.",
    groups: [{ key: "left", label: "Rocas de la izquierda" }, { key: "right", label: "Rocas de la derecha" }],
    assets: [{ url: HEAP_CLEAN, label: "Suelo limpio de Heap" }],
  },
  town: {
    planes: (settings) => placeholderPlanes(TOWN_BOX, settings.rocks && settings.placeholder, settings.occlusion),
    spots: TOWN_SPOTS, groups: [], caption: "Placeholder con colisión",
    description: "El placeholder flotante es un asset translúcido separado del fondo. Puedes rodearlo y pasar detrás: David se ve a través de sus caras. Su huella en el suelo bloquea el paso directo.",
    orderingNote: "La caja se ordena según los pies de David; ocultar su imagen no desactiva la colisión.",
    assets: [{ url: GLASS_BOX, label: "Placeholder translúcido" }, { url: TOWN_CLEAN, label: "Plaza sin el dibujo antiguo" }],
  },
};
