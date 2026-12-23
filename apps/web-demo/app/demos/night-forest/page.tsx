import type { Metadata } from "next";
import NightForest from "./NightForest";

export const metadata: Metadata = { title: "Bosque nocturno · parallax en capas" };

export default function Page() {
  return <NightForest />;
}
