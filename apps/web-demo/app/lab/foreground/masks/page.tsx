import MaskEditor from "../../mask-editor/MaskEditor";
import { editorBackground, REVIEW_SCENES, reviewScene } from "../../../../lab-content/foreground/gallery";

export default async function Page({ searchParams }: { searchParams: Promise<{ scene?: string | string[] }> }) {
  const { scene } = await searchParams;
  const entry = reviewScene(typeof scene === "string" ? scene : undefined);
  return <MaskEditor backgrounds={REVIEW_SCENES.map(editorBackground)} initialBackground={editorBackground(entry)}
    returnHref={`/lab/foreground?scene=${encodeURIComponent(entry.id)}`} />;
}
