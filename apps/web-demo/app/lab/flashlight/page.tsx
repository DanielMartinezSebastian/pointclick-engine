import type { Metadata } from "next";
import FlashlightLab from "./FlashlightLab";
export const metadata: Metadata = { title: "Linterna y destellos · Laboratorio Point & Click", description: "Linterna en la mano y destellos que desaparecen detrás de las siluetas." };
export default function Page() { return <FlashlightLab />; }
