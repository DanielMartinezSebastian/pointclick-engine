import ForegroundLab from "./ForegroundLab";
import { reviewScene } from "../../../lab-content/foreground/gallery";

export default async function Page({ searchParams }: { searchParams: Promise<{ scene?: string | string[] }> }) {
  const { scene } = await searchParams;
  return <ForegroundLab initialSceneId={reviewScene(typeof scene === "string" ? scene : undefined).id} />;
}
