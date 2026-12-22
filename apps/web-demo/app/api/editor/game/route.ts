import { readGame, writeGame } from "../layoutStore";

/** Ajustes de toda la aventura (linterna y superficie de David, 21.07): solo en `next dev`; en otro entorno, 404. */
export async function GET() {
  const result = await readGame();
  return Response.json(result.body, { status: result.status });
}

/** Cuerpo: `{ doc, baseHash? }`. 409 si el archivo cambió desde `baseHash`; 422 si no pasa la validación. */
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
