import type { Metadata } from "next";
import PixelCharacterLab from "./PixelCharacterLab";

export const metadata: Metadata = {
  title: "De 3D a píxeles · Laboratorio",
  description: "Prueba personajes 3D animados, paletas, cuadrícula y exportación de sprites sin IA generativa.",
};

export default function Page() { return <PixelCharacterLab />; }
