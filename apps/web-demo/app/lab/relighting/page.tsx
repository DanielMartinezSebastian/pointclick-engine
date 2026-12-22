import type { Metadata } from "next";
import RelightingLab from "./RelightingLab";

export const metadata: Metadata = { title: "Iluminación integrada · Point & Click", description: "Linterna, volumen, luces y sombras con el renderer de la aventura." };
export default function RelightingPage() { return <RelightingLab />; }
