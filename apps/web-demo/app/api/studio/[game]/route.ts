import path from "node:path";
import { createProjectRoutes } from "@pointclick-engine/engine-studio/project";

/** The games whose editor saves here. */
const GAMES = ["last-light", "adventure"], routes = new Map(GAMES.map((game) => [game, createProjectRoutes({ work: path.join(process.cwd(), "studio", game), game: path.join(process.cwd(), "public/assets/studio", game), url: `/assets/studio/${game}` })]));
type Context = { params: Promise<{ game: string }> };
/** What is done in `?editor`, in the files of the project: only in `next dev`; elsewhere, 404. */
const of = async ({ params }: Context) => (process.env.NODE_ENV === "development" ? routes.get((await params).game) : undefined);
const nowhere = () => Response.json({ code: "not-here", message: "Only while developing." }, { status: 404 });

export async function GET(_: Request, context: Context) { return (await of(context))?.GET() ?? nowhere(); }
export async function PUT(request: Request, context: Context) { return (await of(context))?.PUT(request) ?? nowhere(); }
