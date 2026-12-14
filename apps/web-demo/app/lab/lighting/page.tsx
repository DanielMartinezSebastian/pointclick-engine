import type { Metadata } from "next";
import LightingLab from "./LightingLab";

export const metadata: Metadata = {
  title: "Laboratorio de iluminación · Point & Click",
  description: "Prueba de luces sobre los fondos de la aventura.",
};

export default function LightingPage() {
  return <LightingLab />;
}
