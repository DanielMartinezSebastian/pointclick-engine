"use client";

import dynamic from "next/dynamic";

// Only on the client: the sizes of the panels and the last scene come from `localStorage`.
const Editor = dynamic(() => import("./Editor"), { ssr: false, loading: () => <p style={{ padding: 24, color: "#c9ced8" }}>Cargando el editor…</p> });

export default function EditorClient() {
  return <Editor />;
}
