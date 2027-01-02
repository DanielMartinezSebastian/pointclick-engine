import type { Metadata } from "next";
import OutOfSignal from "./OutOfSignal";

export const metadata: Metadata = { title: "Fuera de señal", description: "Una estación de televisión cerrada, una emisión que no se corta y una sombra que no recuerda su nombre. Aventura corta en cuatro tonos." };

export default function Page() { return <OutOfSignal />; }
