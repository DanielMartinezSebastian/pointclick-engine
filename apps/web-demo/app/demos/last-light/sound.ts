"use client";
// Every sound is made here, with oscillators and noise: there is nothing to download. The rain and the sea never stop; the rest comes when the game asks for it.
import { createSynth } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { Sound } from "../../../demo-content/last-light";

type Place = "pier" | "engine-room" | "lantern-room";
export interface Speakers { play(sound: Sound): void; place(room: string): void; /** The generator goes on running, louder or softer with the room. */ motor(on: boolean): void; mute(muted: boolean): void; close(): void }

const SEA: Record<Place, number> = { pier: .16, "engine-room": .05, "lantern-room": .09 }, MOTOR: Record<Place, number> = { pier: 0, "engine-room": .1, "lantern-room": .035 };
/** Morse for the lamp of the ship: a short and a long. */
const SIGNAL = [1, 1, 3, 1, 3, 1, 1, 3], UNIT = .12;

export function createSpeakers(muted: boolean): Speakers {
  const { context, out, noise, tone, hiss, wake, mute, close } = createSynth({ muted });

  // The sea: slow waves of dark noise, with the rain on top.
  const sea = context.createGain(), source = context.createBufferSource(), low = context.createBiquadFilter(), swell = context.createOscillator(), depth = context.createGain(); sea.gain.value = SEA.pier;
  source.buffer = noise; source.loop = true; low.type = "lowpass"; low.frequency.value = 620; swell.frequency.value = .11; depth.gain.value = 260; swell.connect(depth).connect(low.frequency); source.connect(low).connect(sea).connect(out); source.start(); swell.start();
  // The generator: two low notes that almost agree.
  const engine = context.createGain(), hum = [55, 82.7].map((f) => { const o = context.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; return o; }), soft = context.createBiquadFilter(); engine.gain.value = 0; soft.type = "lowpass"; soft.frequency.value = 240; hum.forEach((o) => { o.connect(soft); o.start(); }); soft.connect(engine).connect(out);

  let room: Place = "pier", running = false;
  const settle = () => { const at = context.currentTime; sea.gain.setTargetAtTime(SEA[room], at, .5); engine.gain.setTargetAtTime(running ? MOTOR[room] : 0, at, .6); };
  const sounds: Record<Sound, () => void> = {
    horn: () => { tone("sawtooth", 98, 96, .16, 1.9, 0, .12); tone("triangle", 147, 145, .16, 1.9, 0, .12); },
    clank: () => { tone("square", 310, 180, .12, .16); tone("triangle", 1240, 900, .1, .3); hiss("bandpass", 2600, .18, .07); },
    creak: () => { for (let i = 0; i < 5; i++) tone("sawtooth", 150 + i * 22, 210 + i * 30, .05, .16, i * .13, .03); hiss("lowpass", 240, .3, .5, .7); },
    jump: () => tone("square", 190, 560, .06, .28),
    click: () => { hiss("highpass", 3000, .2, .03); tone("square", 900, 700, .05, .05); },
    cough: () => { for (let i = 0; i < 3; i++) { hiss("lowpass", 300, .3, .13, i * .19); tone("sawtooth", 70, 45, .12, .15, i * .19); } },
    motor: () => { for (let i = 0; i < 7; i++) tone("sawtooth", 48 + i * 5, 52 + i * 5, .11, .16, i * .1); },
    rattle: () => { for (let i = 0; i < 3; i++) { hiss("highpass", 2400, .07, .025, i * .07); tone("square", 520 + i * 90, 430, .025, .035, i * .07); } },
    bell: () => { tone("sine", 1046, 1040, .13, 1.6); tone("sine", 2130, 2110, .06, .9); tone("triangle", 523, 520, .06, 1.3); },
    zap: () => { tone("square", 1700, 90, .07, .22); hiss("highpass", 4200, .16, .18); },
    static: () => hiss("bandpass", 1900, .1, .55, 0, .06),
    success: () => [392, 523.3, 659.3, 784].forEach((f, i) => tone("triangle", f, f, .12, .5, i * .11)),
    blink: () => { let at = 0; for (const n of SIGNAL) { tone("sine", 1180, 1180, .035, n * UNIT, at); at += (n + 1) * UNIT; } },
  };
  return {
    play(sound) { wake(); sounds[sound](); if (sound === "motor") { running = true; settle(); } },
    place(next) { if (next in SEA) { room = next as Place; settle(); } },
    motor(on) { running = on; settle(); },
    mute, close,
  };
}
