import { readGame, writeGame } from "../layoutStore";

/** Settings of the whole adventure (flashlight and David's surface): only in `next dev`; elsewhere, 404. */
export async function GET() {
  const result = await readGame();
  return Response.json(result.body, { status: result.status });
}

/** Body: `{ doc, baseHash? }`. 409 if the file changed since `baseHash`; 422 if it does not pass validation. */
export async function PUT(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "El cuerpo no es JSON" }, { status: 400 });
  }
  const result = await writeGame(payload);
  return Response.json(result.body, { status: result.status });
}
