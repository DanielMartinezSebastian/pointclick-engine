"use client";
// How much the game takes to draw. It only measures while it is open.
import { useEffect, useRef, useState } from "react";
import { LAYERS } from "../editor/commands";
import type { Result } from "../result";
import { BUDGET_MS } from "../perf/figures";
import { measureLayers, recentFrames, report, watchPerformance, type Costs, type Report } from "../perf/meter";
import { useWords } from "./words";

const SHOWN = 120, TOP_MS = 34, ms = (n: number) => `${n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ms`, tone = (load: number) => (load < 0.5 ? "#7fd88f" : load < 0.9 ? "#ffc857" : "#ff8a70");

/** One bar for each frame: its whole height, the time between two; what is lit, the work. The line is what there is for 60 per second. */
function paint(canvas: HTMLCanvasElement) {
  const paper = canvas.getContext("2d"); if (!paper) return; const { width, height } = canvas, frames = recentFrames(SHOWN), wide = width / SHOWN, up = (n: number) => Math.min(height, (n / TOP_MS) * height);
  paper.clearRect(0, 0, width, height);
  frames.forEach((frame, i) => { const x = (i + SHOWN - frames.length) * wide, work = Math.max(frame.cpu, frame.gpu ?? 0); paper.fillStyle = frame.interval > BUDGET_MS * 1.6 ? "#7a3b3b" : "#2a3a58"; paper.fillRect(x, height - up(frame.interval), wide - 0.5, up(frame.interval)); paper.fillStyle = tone(work / BUDGET_MS); paper.fillRect(x, height - up(work), wide - 0.5, up(work)); });
  paper.fillStyle = "#dfe8f5"; paper.fillRect(0, height - up(BUDGET_MS), width, 1);
}

export function PerfPanel({ tell }: { tell: (answer: Result<unknown>) => void }) {
  const t = useWords(), graph = useRef<HTMLCanvasElement>(null), [now, setNow] = useState<Report | null>(null), [costs, setCosts] = useState<Costs | null>(null), [asking, setAsking] = useState<string | null>(null), [note, setNote] = useState("");
  useEffect(() => {
    const leave = watchPerformance(), drawing = setInterval(() => { if (graph.current) paint(graph.current); }, 100), reading = setInterval(() => setNow(report()), 500);
    return () => { clearInterval(drawing); clearInterval(reading); leave(); };
  }, []);
  const nameOf = (layer: string) => t(LAYERS.find(([key]) => key === layer)?.[1] ?? layer);
  const ask = async () => { setCosts(null); setAsking("…"); const made = await measureLayers((layer) => setAsking(nameOf(layer))); setAsking(null); if (made.ok) setCosts(made.value); tell(made); };
  const copy = async () => { try { await navigator.clipboard.writeText(JSON.stringify({ ...report(), ...(costs ? { layers: costs.layers } : {}) }, null, 1)); setNote(t("Copiado.")); } catch { setNote(t("No se ha podido copiar.")); } };
  const most = costs ? Math.max(0.1, ...costs.layers.map((one) => one.gpu ?? one.cpu)) : 1;
  return <>
    <canvas ref={graph} width={246} height={56} className="pce-studio-graph" role="img" aria-label={t("Lo que ha tardado cada fotograma")} />
    {now ? <dl className="pce-studio-figures" data-testid="perf-figures">
      <dt>{t("Fotogramas por segundo")}</dt><dd>{now.fps}</dd>
      <dt>{t("En los peores momentos")}</dt><dd>{now.low}</dd>
      <dt>{t("Gráfica, por fotograma")}</dt><dd>{now.gpu ? ms(now.gpu.usual) : t("no lo dice")}</dd>
      <dt>{t("Procesador, por fotograma")}</dt><dd>{ms(now.cpu.usual)}</dd>
      <dt>{t("Ocupado, de lo que hay para 60")}</dt><dd style={{ color: tone(now.load) }}>{Math.round(now.load * 100)} %</dd>
      <dt>{t("Llamadas de dibujo")}</dt><dd>{now.calls}</dd>
      <dt>{t("Triángulos")}</dt><dd>{now.triangles.toLocaleString()}</dd>
      <dt>{t("Texturas")}</dt><dd>{now.memory.textures} · {now.memory.textureMb.toLocaleString()} MB</dd>
      <dt>{t("Sombreadores")}</dt><dd>{now.memory.programs}</dd>
      {now.memory.heapMb !== null && <><dt>{t("Memoria de la página")}</dt><dd>{now.memory.heapMb} MB</dd></>}
    </dl> : <p>{t("Midiendo…")}</p>}
    <button type="button" disabled={asking !== null} onClick={() => void ask()}>{asking === null ? t("Medir qué cuesta cada capa") : `${t("Midiendo…")} ${asking}`}</button>
    {costs && <ul className="pce-studio-costs" aria-label={t("Lo que cuesta cada capa")}>{costs.layers.map((one) => { const n = one.gpu ?? one.cpu; return <li key={one.layer}><span>{nameOf(one.layer)}</span><b>{n ? ms(n) : t("casi nada")}</b><i style={{ width: `${(n / most) * 100}%` }} /></li>; })}</ul>}
    <button type="button" disabled={!now} onClick={() => void copy()}>{t("Copiar la medida")}</button>
    {note && <p role="status">{note}</p>}
  </>;
}
