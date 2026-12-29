"use client";
// The part of an old screen that moves: light and shadow painted over the game by a shader. It cannot see what is under it (texts and panels are
// HTML), so it only adds light and takes it away: one transparent canvas, with colour as light and alpha as shadow.
import { useEffect, useRef } from "react";
import type { ScreenMotion } from "./screens";
import { screenStyles as own } from "./classes";

const VERTEX = "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }";
const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 size, tilt;
uniform float line, time, power, pulse;
uniform float lines, shade, gloss, noise, hum, flicker, crawl, tracking, film;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** 1 inside a soft band of half width w around c, going round the edge. */
float band(float x, float c, float w) { float d = abs(fract(x - c + 0.5) - 0.5); return smoothstep(w, 0.0, d); }

void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), uv = px / size, c = uv * 2.0 - 1.0;
  float row = px.y / line + time * crawl, cell = floor(px.y / line), step24 = floor(time * 24.0), shadow = 0.0;
  vec3 light = vec3(0.0);

  // Between two passes of the beam the glass is dark.
  shadow = lines * smoothstep(0.25, 0.85, fract(row));

  // The mains hum: a wide, slow bar, brighter ahead and darker behind.
  float bar = fract(time * 0.07);
  light += vec3(0.85, 0.95, 1.0) * hum * 0.085 * band(uv.y, bar, 0.16);
  shadow += hum * 0.13 * band(uv.y, bar - 0.2, 0.2);

  // Snow, one grain per pixel of the game.
  float grain = hash(floor(px / line) + mod(step24, 61.0) * 7.3) - 0.5;
  light += vec3(max(grain, 0.0)) * noise * 0.26;
  shadow += max(-grain, 0.0) * noise * 0.32;

  // The tube breathes. Slow and shallow on purpose: it must never flash.
  shadow += flicker * 0.05 * (0.5 + 0.5 * sin(time * 7.0) * sin(time * 2.3 + 1.0));

  // Tape: a band that wanders and another one at the foot, torn into white streaks.
  if (tracking > 0.0) {
    float wander = fract(0.35 + 0.28 * sin(time * 0.31) + time * 0.021), torn = band(uv.y, wander, 0.035) + smoothstep(0.955, 1.0, uv.y);
    float streak = step(0.55, hash(vec2(cell, step24))) * step(0.35, hash(vec2(floor(px.x / (line * 9.0)) + step24 * 3.0, cell)));
    light += vec3(0.95, 0.97, 1.0) * tracking * torn * streak * 0.75;
    shadow += tracking * torn * (1.0 - streak) * 0.35;
    light += vec3(0.5, 0.1, 0.35) * tracking * 0.05 * smoothstep(0.0, 0.12, uv.x) * smoothstep(0.3, 0.1, uv.x);
  }

  // Film: scratches that last a moment, specks of dust and a lamp that is never quite steady.
  if (film > 0.0) {
    float beat = floor(time * 3.0), shot = floor(time * 14.0);
    for (int i = 0; i < 3; i++) {
      float n = float(i), x = hash(vec2(beat + n * 17.0, 3.0 + n)), on = step(0.55, hash(vec2(beat, 9.0 + n)));
      float scratch = on * smoothstep(0.0011, 0.0002, abs(uv.x - x - 0.0008 * sin(uv.y * 30.0 + n)));
      if (i == 0) shadow += film * scratch * 0.6; else light += vec3(1.0, 0.95, 0.85) * film * scratch * 0.45;
    }
    for (int i = 0; i < 4; i++) {
      vec2 at = vec2(hash(vec2(shot, 21.0 + float(i))), hash(vec2(shot, 57.0 + float(i))));
      float r = 0.002 + 0.006 * hash(vec2(shot, 91.0 + float(i))), d = length((uv - at) * vec2(size.x / size.y, 1.0));
      shadow += film * 0.75 * step(0.5, hash(vec2(shot, 33.0 + float(i)))) * smoothstep(r, r * 0.6, d + 0.0015 * sin(atan(uv.y - at.y, uv.x - at.x) * 5.0));
    }
    light += vec3(1.0, 0.82, 0.55) * film * (0.045 + 0.02 * sin(time * 9.0) * sin(time * 1.7));
    shadow += film * 0.35 * smoothstep(0.6, 1.25, length(c));
  }

  // The curve of the glass: darker towards the corners.
  shadow += shade * smoothstep(0.62, 1.45, length(c * vec2(0.95, 0.95)));

  // What the glass reflects: a window up on the left and a slanted sheen, that follow whoever is looking.
  vec2 eye = uv + tilt * 0.05;
  float window = smoothstep(0.5, 0.0, length((eye - vec2(0.27, 0.13)) * vec2(1.0, 1.35)));
  float sheen = smoothstep(0.02, 0.0, abs(eye.x + eye.y * 0.45 - 0.36)) * 0.35 + smoothstep(0.39, 0.33, eye.x + eye.y * 0.45);
  light += vec3(0.92, 0.96, 1.0) * gloss * (window * 0.13 + sheen * 0.035);

  // A change of scene shakes the signal: torn rows and a bright bar on its way out.
  if (pulse > 0.0) {
    float strip = floor(uv.y * 28.0), tear = step(0.72, hash(vec2(strip, step24))) * pulse;
    light += vec3(0.8, 0.9, 1.0) * tear * step(0.4, hash(floor(px / (line * vec2(3.0, 1.0))) + step24)) * 0.4;
    shadow += tear * 0.35;
    light += vec3(1.0) * pulse * 0.3 * smoothstep(0.09, 0.0, abs(uv.y - (1.0 - pulse) * 1.15));
  }

  // Switching on: a dot, a line, and the picture opens.
  if (power < 1.0) {
    float wide = smoothstep(0.0, 0.35, power), tall = smoothstep(0.3, 0.9, power), open = max(tall, 0.006);
    float inside = smoothstep(wide + 0.004, wide, abs(c.x)) * smoothstep(open + 0.004, open, abs(c.y));
    float beam = inside * (1.0 - smoothstep(0.35, 1.0, power));
    light = light * inside + vec3(0.85, 0.95, 1.0) * beam;
    shadow = max(shadow, 1.0 - inside);
  }
  gl_FragColor = vec4(light, clamp(shadow, 0.0, 1.0));
}`;

const FRAME_MS = 1000 / 30, POWER_MS = 750, PULSE_MS = 420;
const NAMES = ["size", "tilt", "line", "time", "power", "pulse", "lines", "shade", "gloss", "noise", "hum", "flicker", "crawl", "tracking", "film"] as const;

function compile(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { if (!gl.isContextLost()) console.warn("ScreenShader:", gl.getShaderInfoLog(shader)); return null; }
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "at");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return { gl, at: Object.fromEntries(NAMES.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<(typeof NAMES)[number], WebGLUniformLocation | null> };
}

export interface ScreenShaderProps {
  motion: ScreenMotion;
  /** Height of a line in device pixels, from the height of the layer in CSS pixels. */
  line: (height: number) => number;
  /** Nothing moves: one drawing, with the lines, the shade and the reflection. */
  still: boolean;
  /** When it changes, the signal shakes. */
  pulse?: string | number;
  /** When it changes, it switches on; without it, on appearing. */
  powerOn?: string | number;
  /** Without WebGL, whoever uses it paints something else. */
  onFail: () => void;
  "data-screen-layer": string;
}

export function ScreenShader({ motion, line, still, pulse, powerOn, onFail, "data-screen-layer": kind }: ScreenShaderProps) {
  const ref = useRef<HTMLCanvasElement>(null), repaint = useRef<() => void>(() => undefined), latest = useRef({ motion, line, onFail }), shaken = useRef(-Infinity), scene = useRef(pulse), switched = useRef<{ by: typeof powerOn; at: number | null }>({ by: powerOn, at: powerOn === undefined ? null : -Infinity });
  useEffect(() => { latest.current = { motion, line, onFail }; });
  useEffect(() => { if (switched.current.by !== powerOn) switched.current = { by: powerOn, at: performance.now() }; }, [powerOn]);
  useEffect(() => { if (scene.current !== pulse) { scene.current = pulse; shaken.current = performance.now(); } }, [pulse]);
  useEffect(() => {
    const canvas = ref.current, made = canvas && compile(canvas);
    if (!canvas) return;
    if (!made) { latest.current.onFail(); return; }
    const { gl, at } = made, born = performance.now(), tilt = { x: 0, y: 0, toX: 0, toY: 0 };
    let frame = 0, last = 0;
    const paint = (now: number) => {
      const dpr = window.devicePixelRatio || 1, width = Math.round(canvas.clientWidth * dpr), height = Math.round(canvas.clientHeight * dpr), { motion: look, line: tall } = latest.current;
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; gl.viewport(0, 0, width, height); }
      tilt.x += (tilt.toX - tilt.x) * 0.08; tilt.y += (tilt.toY - tilt.y) * 0.08;
      gl.uniform2f(at.size, width, height);
      gl.uniform2f(at.tilt, tilt.x, tilt.y);
      gl.uniform1f(at.line, tall(canvas.clientHeight));
      // It starts again every ten minutes: with bigger numbers the noise shows its seams.
      gl.uniform1f(at.time, still ? 1 : ((now - born) / 1000) % 600);
      gl.uniform1f(at.power, still || !look.power ? 1 : Math.max(0, Math.min(1, (now - (switched.current.at ?? born)) / POWER_MS)));
      gl.uniform1f(at.pulse, still ? 0 : Math.max(0, 1 - (now - shaken.current) / PULSE_MS) * look.pulse);
      for (const name of ["lines", "shade", "gloss"] as const) gl.uniform1f(at[name], look[name]);
      for (const name of ["noise", "hum", "flicker", "crawl", "tracking", "film"] as const) gl.uniform1f(at[name], still ? 0 : look[name]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => { frame = requestAnimationFrame(loop); if (now - last < FRAME_MS - 2) return; last = now; paint(now); };
    repaint.current = () => { if (still) paint(performance.now()); };
    const watch = new ResizeObserver(() => repaint.current());
    const onPointer = (e: PointerEvent) => { tilt.toX = e.clientX / window.innerWidth - 0.5; tilt.toY = e.clientY / window.innerHeight - 0.5; };
    const onLost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(frame); latest.current.onFail(); };
    canvas.addEventListener("webglcontextlost", onLost);
    if (still) watch.observe(canvas); else { window.addEventListener("pointermove", onPointer, { passive: true }); frame = requestAnimationFrame(loop); }
    return () => { repaint.current = () => undefined; cancelAnimationFrame(frame); watch.disconnect(); window.removeEventListener("pointermove", onPointer); canvas.removeEventListener("webglcontextlost", onLost); };
  }, [still]);
  // Without a loop, whatever changes has to be painted again.
  useEffect(() => repaint.current(), [motion, line]);
  return <canvas ref={ref} data-screen-layer={kind} data-testid="screen-shader" aria-hidden="true" className={`${own.layer} ${own.shader}`} />;
}
