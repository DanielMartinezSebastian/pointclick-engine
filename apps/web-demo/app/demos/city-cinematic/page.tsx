import type { Metadata } from "next";
import CityCinematic from "./CityCinematic";

export const metadata: Metadata = { title: "Mini ciudad · cinemática 2.5D" };

export default function Page() {
  return <CityCinematic />;
}
