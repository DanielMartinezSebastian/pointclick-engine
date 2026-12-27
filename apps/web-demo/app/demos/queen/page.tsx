import type { Metadata } from "next";
import Queen from "./Queen";

export const metadata: Metadata = { title: "Flight of the Amazon Queen · Prueba de una sala", robots: { index: false } };

export default function Page() {
  return <Queen />;
}
