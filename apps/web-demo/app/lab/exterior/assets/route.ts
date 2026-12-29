import { readFile } from "node:fs/promises";
import path from "node:path";

/** Previews originals without publishing them or allowing arbitrary paths of the disk. */
export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("image") ?? "";
  const file = name === "day" ? "window-sky/v1.png" : /^v\d+\.png$/.test(name) ? `window-sky-night/${name}` : "";
  if (!file) return new Response("Imagen no permitida", { status: 400 });
  try {
    const data = await readFile(path.join(process.cwd(), "assets-src/generated/raw", file));
    return new Response(data, { headers: { "Content-Type": "image/png", "Cache-Control": "no-cache" } });
  } catch { return new Response("Imagen no disponible", { status: 404 }); }
}
