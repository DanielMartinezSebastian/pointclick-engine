// The server of a project made with Vite, for the editor to save in its files: `plugins: [react(), pointclickStudio()]`. Only while developing: it is not in what is built.
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { createProjectRoutes } from "../project";

export interface StudioPluginOptions {
  /** What is needed to go on another day. `studio` by default. */
  work?: string;
  /** What the game loads. `public/studio` by default. */
  game?: string;
  /** Where the game finds that folder. `./studio` by default, that is right wherever it is hosted. */
  url?: string;
}
/** Where the editor asks (`project` of its game). */
export const STUDIO_ADDRESS = "/__studio";
/** What of Vite is used here: it is not a dependency. */
interface Server { config: { root: string }; middlewares: { use(at: string, answer: (request: IncomingMessage, response: ServerResponse) => void): void } }

export function pointclickStudio({ work = "studio", game = "public/studio", url = "./studio" }: StudioPluginOptions = {}) {
  return {
    name: "pointclick-studio", apply: "serve" as const,
    // Prepared with the rest: if it came later, there would be two engines on the page.
    config: () => ({ optimizeDeps: { include: ["@pointclick-engine/engine-studio", /* Whoever plays the game by itself goes apart, and asks for it later. */ "@pointclick-engine/engine-core/testing"] } }),
    configureServer({ config: { root }, middlewares }: Server) {
      const routes = createProjectRoutes({ work: path.resolve(root, work), game: path.resolve(root, game), url });
      middlewares.use(STUDIO_ADDRESS, (request, response) => {
        void (async () => {
          const chunks: Buffer[] = []; for await (const chunk of request) chunks.push(chunk as Buffer); const method = request.method ?? "GET";
          const answer = method === "GET" ? await routes.GET() : method === "PUT" ? await routes.PUT(new Request("http://localhost/", { method, headers: Object.entries(request.headers).flatMap(([name, value]) => (typeof value === "string" ? [[name, value] as [string, string]] : [])), body: Buffer.concat(chunks) })) : new Response(null, { status: 405 });
          response.writeHead(answer.status, Object.fromEntries(answer.headers)); response.end(Buffer.from(await answer.arrayBuffer()));
        })().catch((error: unknown) => { response.writeHead(500, { "content-type": "application/json" }); response.end(JSON.stringify({ code: "cannot-save", message: error instanceof Error ? error.message : String(error) })); });
      });
    },
  };
}
