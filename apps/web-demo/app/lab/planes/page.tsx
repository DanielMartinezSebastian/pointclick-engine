import type { Metadata } from "next";
import PlanesLab from "./PlanesLab";

export const metadata: Metadata = {
  title: "Laboratorio de planos · Point & Click",
  description: "Planos de escena con huecos, orden por los pies y cámara con seguimiento.",
};

export default function PlanesPage() {
  return <PlanesLab />;
}
