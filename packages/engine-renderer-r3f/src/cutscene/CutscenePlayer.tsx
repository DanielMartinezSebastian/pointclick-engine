"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { type CutsceneSequence, type CutsceneStep } from "@pointclick-engine/engine-core";
import { cutsceneAssets, cutsceneFrameRect, cutsceneStepKind } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";
import { audioSource, preloadAudio } from "../audio/preloadAudio";
import { playCutsceneVoice } from "./voice";

export interface CutsceneVolumes { voice?: number; sound?: number; music?: number }

export interface CutscenePlayerProps {
  sequence: CutsceneSequence;
  /** At the end (`skipped`: the player skipped it). */
  onEnd: (skipped: boolean) => void;
  /** Touching, clicking, Escape or Enter skip all of it (like ESC in the originals). On by default. */
  skippable?: boolean;
  /** Without sound (voices are still waited for, by their length). */
  muted?: boolean;
  /** Volume (0 to 1) of each part, for the player's settings. Full by default. */
  volumes?: CutsceneVolumes;
  /** Subtitle of the current voice; by default, white text at the bottom. A game paints its own (its font, its colour). */
  renderSubtitle?: (text: string, speaker: string | undefined) => ReactNode;
  /** Notice that it can be skipped: a text goes at the top right; an element of your own places itself. `null` removes it. */
  skipHint?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

interface Running {
  cancelled: boolean;
  images: Map<string, HTMLImageElement>;
  voice: HTMLAudioElement | null;
  voiceDone: Promise<void>;
  stopVoice?: () => void;
  stop: () => void;
  sound: HTMLAudioElement | null;
  music: HTMLAudioElement | null;
  anim: { stop: () => void; done: Promise<void> } | null;
}

/** Loaded image, or null if it fails: a broken image must not stop the sequence (`drawImage` would throw). */
const loadImage = (url: string) => new Promise<HTMLImageElement | null>((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => {
    console.warn(`CutscenePlayer: could not load ${url}`);
    resolve(null);
  };
  img.src = url;
});

/**
 * Plays a `CutsceneSequence` over the whole of its container: a canvas of the native size scaled without smoothing, fades to black, frame by frame
 * animations, voices that are waited for, background sound and music. It loads its images before starting and its audio as it goes. Meant for the
 * introductions and video sequences of classic adventures.
 */
export function CutscenePlayer({
  sequence, onEnd, skippable = true, muted = false, volumes, renderSubtitle, skipHint = "Tap or press Escape to skip", className, style,
}: CutscenePlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<Running | null>(null);
  const mutedRef = useRef(muted);
  const volumesRef = useRef(volumes);
  const onEndRef = useRef(onEnd);
  useEffect(() => { onEndRef.current = onEnd; }, [onEnd]);
  const [subtitle, setSubtitle] = useState<{ text: string; speaker?: string } | null>(null);
  const [opacity, setOpacity] = useState(0);
  const [fadeMs, setFadeMs] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    mutedRef.current = muted;
    const run = runRef.current;
    volumesRef.current = volumes;
    for (const part of ["voice", "sound", "music"] as const) {
      const el = run?.[part];
      if (el) { el.muted = muted; el.volume = volumes?.[part] ?? 1; }
    }
  }, [muted, volumes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    const leave = new AbortController();
    const run: Running = { cancelled: false, images: new Map(), voice: null, voiceDone: Promise.resolve(), sound: null, music: null, anim: null, stop: () => {} };
    runRef.current = run;
    setReady(false);
    setSubtitle(null);
    setOpacity(0);
    const audio = (part: keyof CutsceneVolumes, url: string, loop = false, play = true) => {
      const el = new Audio(audioSource(url));
      el.loop = loop;
      el.muted = mutedRef.current;
      el.volume = volumesRef.current?.[part] ?? 1;
      if (play) void el.play().catch(() => undefined);
      return el;
    };
    const timers = new Map<ReturnType<typeof setTimeout>, () => void>();
    const stopAll = () => {
      run.anim?.stop();
      run.stopVoice?.();
      for (const [timer, resolve] of timers) { clearTimeout(timer); resolve(); }
      timers.clear();
      for (const el of [run.voice, run.sound, run.music]) el?.pause();
    };
    run.stop = stopAll;
    const sleep = (ms: number) => new Promise<void>((resolve) => {
      const timer = setTimeout(() => { timers.delete(timer); resolve(); }, ms);
      timers.set(timer, resolve);
    });
    const black = () => { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, canvas.width, canvas.height); };

    const fade = async (to: number, ms: number) => {
      setFadeMs(ms);
      setOpacity(to);
      await sleep(ms);
    };

    const startAnimation = (id: string) => {
      run.anim?.stop();
      const anim = sequence.animations[id];
      const sheet = anim ? run.images.get(anim.sheet) : undefined;
      if (!anim || !sheet) return;
      let frame = 0;
      let timer: ReturnType<typeof setInterval> | null = null;
      let finish = () => {};
      const done = new Promise<void>((resolve) => { finish = resolve; });
      // A whole frame at (0, 0) or a patch in its place (width 0: this frame changes nothing).
      const draw = () => {
        const [sx, sy, w, h, dx, dy] = cutsceneFrameRect(anim, frame);
        if (w > 0 && h > 0) ctx.drawImage(sheet, sx, sy, w, h, dx, dy, w, h);
      };
      draw();
      timer = setInterval(() => {
        frame++;
        if (frame >= anim.frames) { stop(); return; }
        draw();
      }, anim.frameMs);
      const stop = () => {
        if (timer) clearInterval(timer);
        timer = null;
        finish();
      };
      run.anim = { stop, done };
    };

    const step = async (s: CutsceneStep) => {
      switch (cutsceneStepKind(s)) {
        case "show": {
          const img = run.images.get((s as { show: string }).show);
          black();
          if (img) ctx.drawImage(img, 0, 0);
          return;
        }
        case "fadeIn": return fade(1, (s as { fadeIn: number }).fadeIn);
        case "fadeOut": return fade(0, (s as { fadeOut: number }).fadeOut);
        case "animate": {
          const { animate, wait } = s as { animate: string; wait?: boolean };
          startAnimation(animate);
          if (wait) await run.anim?.done;
          return;
        }
        case "waitAnimation": await run.anim?.done; return;
        case "stopAnimation": run.anim?.stop(); return;
        case "voice": {
          const { voice, text, speaker } = s as { voice: string; text?: string; speaker?: string };
          run.stopVoice?.();
          const el = audio("voice", voice, false, false);
          run.voice = el;
          setSubtitle(text ? { text, ...(speaker ? { speaker } : {}) } : null);
          const playing = playCutsceneVoice(el, () => { if (!run.cancelled && run.voice === el) setSubtitle(null); });
          run.voiceDone = playing.done;
          run.stopVoice = playing.stop;
          return;
        }
        case "waitVoice": await run.voiceDone; return;
        case "sound": {
          const { sound, loop } = s as { sound: string; loop?: boolean };
          run.sound?.pause();
          run.sound = audio("sound", sound, loop ?? false);
          return;
        }
        case "stopSound": run.sound?.pause(); run.sound = null; return;
        case "music": run.music?.pause(); run.music = audio("music", (s as { music: string }).music, true); return;
        case "delay": await sleep((s as { delay: number }).delay); return;
        case "clear": { const [x, y, w, h] = (s as { clear: [number, number, number, number] }).clear; ctx.fillStyle = "#000"; ctx.fillRect(x, y, w, h); return; }
      }
    };

    void (async () => {
      const { images, audio: sounds } = cutsceneAssets(sequence);
      await Promise.all(images.map(async (url) => {
        const img = await loadImage(url);
        if (img) run.images.set(url, img);
      }));
      if (run.cancelled) return;
      setReady(true);
      void preloadAudio(sounds, leave.signal);
      black();
      for (const s of sequence.steps) {
        if (run.cancelled) return;
        await step(s);
      }
      if (run.cancelled) return;
      run.cancelled = true;
      stopAll();
      onEndRef.current(false);
    })();

    return () => {
      run.cancelled = true;
      leave.abort();
      stopAll();
    };
  }, [sequence]);

  useEffect(() => {
    if (!skippable) return;
    const skip = () => {
      const run = runRef.current;
      if (!run || run.cancelled) return;
      run.cancelled = true;
      run.stop();
      onEndRef.current(true);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") skip(); };
    window.addEventListener("keydown", onKey);
    const canvas = canvasRef.current?.parentElement;
    canvas?.addEventListener("pointerup", skip);
    return () => { window.removeEventListener("keydown", onKey); canvas?.removeEventListener("pointerup", skip); };
  }, [skippable]);

  const [w, h] = sequence.size;
  return (
    <div className={className} style={{ position: "relative", background: "#000", overflow: "hidden", ...style }} data-testid="cutscene">
      <canvas
        ref={canvasRef}
        width={w}
        height={h}
        style={{
          position: "absolute", inset: 0, margin: "auto", width: "100%", height: "100%", objectFit: "contain",
          imageRendering: "pixelated", opacity, transition: `opacity ${fadeMs}ms linear`,
        }}
      />
      {subtitle && (renderSubtitle ? renderSubtitle(subtitle.text, subtitle.speaker) : (
        <p style={{ position: "absolute", left: "8%", right: "8%", bottom: "6%", margin: 0, color: "#fff", textAlign: "center", font: "600 18px/1.35 system-ui, sans-serif", textShadow: "0 2px 3px #000, 0 0 2px #000" }}>
          {subtitle.text}
        </p>
      ))}
      {ready && skippable && typeof skipHint !== "string" && skipHint}
      {ready && skippable && typeof skipHint === "string" && (
        <span style={{ position: "absolute", right: 10, top: 8, color: "#ffffff88", font: "12px system-ui, sans-serif" }}>{skipHint}</span>
      )}
    </div>
  );
}
