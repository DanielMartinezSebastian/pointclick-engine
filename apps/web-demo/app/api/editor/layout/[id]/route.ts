import { readLayout, writeLayout } from "../../layoutStore";

/** Layout JSON of a scene: only in `next dev`; elsewhere, 404. */
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const result = await readLayout(id);
  return Response.json(result.body, { status: result.status });
}

/** Body: `{ doc, baseHash? }`. 409 if the file changed since `baseHash`; 422 if it does not pass validation. */
export async function PUT(request: Request, { params }: Context) {
  const { id } = await params;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "El cuerpo no es JSON" }, { status: 400 });
  }
  const result = await writeLayout(id, payload);
  return Response.json(result.body, { status: result.status });
}
