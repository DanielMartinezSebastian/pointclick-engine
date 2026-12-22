import { readLayout, writeLayout } from "../../layoutStore";

/** JSON de colocación de una escena (21.04): solo en `next dev`; en otro entorno, 404. */
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const result = await readLayout(id);
  return Response.json(result.body, { status: result.status });
}

/** Cuerpo: `{ doc, baseHash? }`. 409 si el archivo cambió desde `baseHash`; 422 si no pasa la validación. */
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
