import type { Metadata } from "next";
import DepthLab from "./DepthLab";

export const metadata: Metadata = {
  title: "Laboratorio de profundidad · Point & Click",
  description: "Capas, parallax, foco y cámara en un dormitorio de prueba.",
};

export default function DepthPage() { return <DepthLab />; }
