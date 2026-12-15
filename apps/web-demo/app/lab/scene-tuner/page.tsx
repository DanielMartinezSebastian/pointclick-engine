import { readdir } from "node:fs/promises";
import path from "node:path";
import SceneTuner from "./SceneTuner";

export default async function Page() {
  const files = await readdir(path.join(process.cwd(), "public/assets/adventure/background"));
  const layers = files.filter((f) => /(?:dark|emissive)/i.test(f) && /\.(png|jpe?g|webp)$/i.test(f)).map((f) => `/assets/adventure/background/${f}`);
  return <SceneTuner layers={layers} />;
}
