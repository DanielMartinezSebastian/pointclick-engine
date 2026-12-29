import type { Metadata } from "next";
import LastLight from "./LastLight";

export const metadata: Metadata = { title: "The Last Light · La última luz", description: "A robot fell asleep, the lighthouse went dark, and a ship is coming. A short pixel art adventure." };

export default function Page() {
  return <LastLight />;
}
