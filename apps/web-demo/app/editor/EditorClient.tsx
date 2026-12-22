"use client";

import dynamic from "next/dynamic";

// Solo en el cliente: los tamaños de los paneles y la última escena salen de `localStorage`.
const Editor = dynamic(() => import("./Editor"), { ssr: false, loading: () => <p style={{ padding: 24, color: "#c9ced8" }}>Cargando el editor…</p> });

export default function EditorClient() {
  return <Editor />;
}
