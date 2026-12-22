import type { Metadata } from "next";
import VolumeLab from "./VolumeLab";

export const metadata: Metadata = {
  title: "Volumen por píxel · Point & Click",
  description: "Prueba de iluminación direccional de sprites con mapas de normales.",
};

export default function VolumePage() { return <VolumeLab />; }
