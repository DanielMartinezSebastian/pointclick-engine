import { access, readdir } from "node:fs/promises";
import path from "node:path";
import { adventureScenes } from "../../../adventure-content/scenes";
import { exteriorCatalog } from "../../../lab-content/exterior/catalog";
import ExteriorLab from "./ExteriorLab";

export default async function Page() {
  const root = path.join(process.cwd(), "assets-src/generated/raw/window-sky-night");
  let nights: string[] = [];
  try { nights = (await readdir(root)).filter((f) => /^v\d+\.png$/.test(f)).sort(); } catch { /* The art may not have been made yet. */ }
  let hasArt = false;
  try {
    await Promise.all(["assets-src/generated/raw/window-sky/v1.png", "public/assets/adventure/background/bg-window-mountains.png", "public/assets/adventure/background/bg-window-skyline.png"].map((p) => access(path.join(process.cwd(), p))));
    hasArt = true;
  } catch { /* Without layers available, the catalogue offers the placeholder corridor. */ }
  const scenes = exteriorCatalog(adventureScenes, hasArt);
  return <ExteriorLab scenes={scenes} nights={nights} />;
}
