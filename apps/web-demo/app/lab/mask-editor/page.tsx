import { readdir } from "node:fs/promises";
import path from "node:path";
import MaskEditor from "./MaskEditor";

export default async function Page() {
  const entries = await readdir(path.join(process.cwd(), "public/assets/adventure/background"));
  const backgrounds = entries.filter((entry) => entry.toLowerCase().endsWith(".jpg")).sort();
  return <MaskEditor backgrounds={backgrounds} />;
}
