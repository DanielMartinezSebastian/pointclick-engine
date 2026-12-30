/** Sounds made on the spot, with oscillators and noise: there is nothing to download. */
export interface Synth {
  /** For whatever stays on (the sea, a motor): connect it to `out`. */
  readonly context: AudioContext;
  readonly out: GainNode;
  /** Two seconds of white noise, always the same, to loop. */
  readonly noise: AudioBuffer;
  /** A note that goes from one pitch to another (Hz) in `length` seconds, as loud as `peak`. */
  tone(type: OscillatorType, from: number, to: number, peak: number, length: number, delay?: number, attack?: number): void;
  /** Noise through a filter: a blow, a spark, the static of a radio. */
  hiss(type: BiquadFilterType, frequency: number, peak: number, length: number, delay?: number, attack?: number): void;
  /** Browsers want a click before anything sounds: call it with each sound. */
  wake(): void;
  mute(muted: boolean): void;
  close(): void;
}

/** `volume`: that of everything, from 0 to 1. Only in the browser. */
export function createSynth({ volume = 0.8, muted = false }: { volume?: number; muted?: boolean } = {}): Synth {
  const context = new AudioContext(), out = context.createGain(); out.gain.value = muted ? 0 : volume; out.connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate), data = noise.getChannelData(0); let seed = 7;
  for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = seed / 1073741824 - 1; }
  const envelope = (at: number, peak: number, attack: number, length: number) => { const g = context.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + length); g.connect(out); return g; };
  return {
    context, out, noise,
    tone(type, from, to, peak, length, delay = 0, attack = 0.01) {
      const at = context.currentTime + delay, o = context.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + length);
      o.connect(envelope(at, peak, attack, length)); o.start(at); o.stop(at + length);
    },
    hiss(type, frequency, peak, length, delay = 0, attack = 0.005) {
      const at = context.currentTime + delay, s = context.createBufferSource(), f = context.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = frequency; f.Q.value = 1.2;
      s.connect(f).connect(envelope(at, peak, attack, length)); s.start(at); s.stop(at + length);
    },
    wake() { if (context.state === "suspended") void context.resume(); },
    mute(off) { out.gain.setTargetAtTime(off ? 0 : volume, context.currentTime, 0.05); },
    close() { void context.close(); },
  };
}
