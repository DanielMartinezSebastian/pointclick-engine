import type { Metadata } from "next";
import { Jersey_15 } from "next/font/google";
import "trama-ui/styles.css";
import own from "./landing.module.css";

const display = Jersey_15({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-landing" });

const title = "Una aventura de 1994, en tu navegador";
const description = "Beneath a Steel Sky llevado entero a la web: con sus voces, en siete idiomas y en el móvil. Juégalo gratis y mira cómo está hecho por dentro.";
const image = { url: "/assets/demos/bass/og.jpg", width: 1200, height: 630, alt: "Foster y Joey en la pasarela de la fábrica, junto al título Beneath a Steel Sky" };

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://pointclick-engine-web-demo.vercel.app"),
  title: `${title} · Martínez Sebastián`,
  description,
  alternates: { canonical: "/beneath-a-steel-sky" },
  openGraph: { type: "website", locale: "es_ES", siteName: "Martínez Sebastián", url: "/beneath-a-steel-sky", title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image.url] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  // La demo fija el `body` y desplaza dentro; aquí lo suelta para que la página se desplace entera, como pide el scroll fijado.
  return (
    <div className={`${own.root} ${display.variable}`}>
      <style>{"html, body { overflow: visible !important; height: auto !important; }"}</style>
      {children}
    </div>
  );
}
