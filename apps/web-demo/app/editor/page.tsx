import type { Metadata } from "next";
import NewAdventure from "./NewAdventure";

export const metadata: Metadata = { title: "Editor · Point & Click Engine", description: "Make a point and click adventure in the browser: draw its rooms, say what happens in them, and play it at once." };

export default function Page() { return <NewAdventure />; }
