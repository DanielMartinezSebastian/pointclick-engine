import { access, readdir } from "node:fs/promises";
import path from "node:path";
import { adventureScenes } from "../../../adventure-content/scenes";
import { exteriorCatalog } from "../../../lab-content/exterior/catalog";
import ExteriorLab from "./ExteriorLab";

export default async function Page() {
  const root = path.join(process.cwd(), "assets-src/generated/raw/window-sky-night");
  let nights: string[] = [];
  try { nights = (await readdir(root)).filter((f) => /^v\d+\.png$/.test(f)).sort(); } catch { /* El arte puede no estar generado aún. */ }
  let hasArt = false;
  try {
    await Promise.all(["assets-src/generated/raw/window-sky/v1.png", "public/assets/adventure/background/bg-window-mountains.png", "public/assets/adventure/background/bg-window-skyline.png"].map((p) => access(path.join(process.cwd(), p))));
    hasArt = true;
  } catch { /* Sin capas disponibles, el catálogo ofrece el pasillo provisional. */ }
  const scenes = exteriorCatalog(adventureScenes, hasArt);
  return <ExteriorLab scenes={scenes} nights={nights} />;
}
