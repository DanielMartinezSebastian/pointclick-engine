import { listAssets } from "../layoutStore";

/** The images of public/assets for the editor: only in `next dev`; elsewhere, 404. */
export async function GET() {
  const result = await listAssets();
  return Response.json(result.body, { status: result.status });
}
