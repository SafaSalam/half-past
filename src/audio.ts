/** Every sound is made here as it plays; there are no audio files. */
let ctx: AudioContext | null = null;
let hiss: AudioBuffer;
let timer = 0;
let bus: GainNode | null = null;

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  void ctx.resume();
  return ctx;
}

function noise(freq: number, gain: number, secs: number, type: BiquadFilterType = 'bandpass') {
  const a = audio(), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
  s.buffer = hiss; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.15); g.gain.setValueAtTime(gain, t + secs - 0.3); g.gain.linearRampToValueAtTime(0, t + secs);
  s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + secs);
}

function note(freq: number, at: number, len: number, gain: number, type: OscillatorType = 'triangle') {
  const a = ctx!, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq; o.detune.value = (Math.random() - 0.5) * 10;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(bus!); o.start(at); o.stop(at + len);
}

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[50, 65, 69, 72, 76], [43, 65, 69, 71, 76], [48, 64, 67, 71, 74], [45, 61, 67, 70, 76]];
const TUNE = [81, 79, 76, 74, 72, 69];

export function setMusic(on: boolean) {
  clearInterval(timer);
  const a = audio();
  if (bus) { bus.gain.linearRampToValueAtTime(0, a.currentTime + 0.4); bus = null; }
  if (!on) return;
  bus = a.createGain(); bus.gain.value = 0.5;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500;
  bus.connect(f).connect(a.destination);
  let bar = 0, next = a.currentTime + 0.1;
  const beat = 60 / 74;
  const fillBar = () => {
    if (!bus) return;
    while (next < a.currentTime + 1.5) {
      const [root, ...rest] = CHORDS[bar % 4];
      note(hz(root), next, beat * 1.8, 0.22, 'sine'); note(hz(root + 7), next + beat * 2.5, beat, 0.13, 'sine');
      rest.forEach((n, i) => { note(hz(n), next + i * 0.018, beat * 2.2, 0.06); note(hz(n), next + beat * 2.5 + i * 0.012, beat * 1.3, 0.04); });
      for (let i = 0; i < 4; i++) if (Math.random() < 0.45) note(hz(TUNE[Math.floor(Math.random() * TUNE.length)]), next + (i + 0.66 * (Math.random() < 0.5 ? 1 : 0)) * beat, beat * 0.9, 0.05, 'sine');
      next += beat * 4; bar++;
    }
  };
  fillBar(); timer = window.setInterval(fillBar, 400);
}

export const steam = () => { noise(4200, 0.05, 2.8, 'highpass'); noise(160, 0.12, 2.2); };
export const purr = () => { for (let i = 0; i < 9; i++) setTimeout(() => noise(90, 0.25, 0.34, 'lowpass'), i * 130); };
export const click = () => noise(2600, 0.12, 0.31);
