import { listAssets } from "../layoutStore";

/** Las imágenes de public/assets para el editor (21.15): solo en `next dev`; en otro entorno, 404. */
export async function GET() {
  const result = await listAssets();
  return Response.json(result.body, { status: result.status });
}
