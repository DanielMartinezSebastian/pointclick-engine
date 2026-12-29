import type { Metadata } from "next";
import BassAdventure from "./BassAdventure";

const title = "Beneath a Steel Sky · Juégalo en el navegador";
const description = "La aventura gráfica de 1994 (freeware, © Revolution Software) completa, con sus voces y en siete idiomas, en el ordenador o en el móvil y sin instalar nada. Hecha con Point & Click Game Engine.";
const image = { url: "/assets/demos/bass/og.jpg", width: 1200, height: 630, alt: "Foster y Joey en la pasarela de la fábrica, junto al título Beneath a Steel Sky" };

export const metadata: Metadata = {
  // Social networks ask for the image with its full address. Vercel gives the production one at build time.
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://pointclick-engine-web-demo.vercel.app"),
  title,
  description,
  openGraph: { type: "website", locale: "es_ES", siteName: "Point & Click Game Engine", url: "/demos/bass", title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image.url] },
};

export default function Page() {
  return <BassAdventure />;
}
