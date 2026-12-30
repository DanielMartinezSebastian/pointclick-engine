import type { Metadata } from "next";
import LastLight from "./LastLight";

const title = "The Last Light · La última luz", description = "A robot fell asleep, the lighthouse went dark, and a ship is coming. A short pixel art adventure.";
/** Made by `scripts/last-light-share.mjs` from the title of the game. */
const image = { url: "/assets/demos/last-light/share.jpg", width: 1200, height: 630, alt: "A yellow robot on a stormy night at sea, under the moon, and the words The Last Light" };
export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://pointclick-engine-web-demo.vercel.app"),
  title, description,
  openGraph: { type: "website", locale: "en_GB", alternateLocale: "es_ES", siteName: "Point & Click Game Engine", url: "/demos/last-light", title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image.url] },
};

export default function Page() {
  return <LastLight />;
}
