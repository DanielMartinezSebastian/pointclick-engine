import type { Metadata } from "next";
import Observatory from "./Observatory";

export const metadata: Metadata = { title: "El observatorio apagado · aventura clásica" };

export default function Page() {
  return <Observatory />;
}
