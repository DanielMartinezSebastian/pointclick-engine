import type { Metadata } from "next";
import LabIndex from "./LabIndex";

export const metadata: Metadata = {
  title: "Laboratorios · Point & Click",
  description: "Todos los laboratorios del motor: iluminación, volumen, profundidad, efectos y herramientas de escenas.",
};

export default function LabPage() { return <LabIndex />; }
