import type { Metadata } from "next";
import SignalLab from "./SignalLab";

export const metadata: Metadata = { title: "Fuera de señal · Laboratorio" };

export default function Page() { return <SignalLab />; }
