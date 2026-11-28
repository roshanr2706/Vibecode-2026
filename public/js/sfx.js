// Sounds. Tries /sfx/<name>.mp3 first; if missing, falls back to a cheap synth.
let ctx;
const ac = () => (ctx ??= new (window.AudioContext || window.webkitAudioContext)());
const available = {}; // name -> Promise<boolean>

function hasFile(name) {
  return (available[name] ??= fetch(`/sfx/${name}.mp3`, { method: 'HEAD' })
    .then((r) => r.ok && !(r.headers.get('content-type') || '').includes('text/html'))
    .catch(() => false));
}

// segment: [i, n] plays only the i-th of n equal slices (huss.mp3 holds 3 HUSSes).
export async function play(name, { pitch = 1, segment } = {}) {
  if (await hasFile(name)) {
    const a = new Audio(`/sfx/${name}.mp3`);
    a.preservesPitch = false;
    a.playbackRate = pitch;
    try {
      if (segment) {
        const [i, n] = segment;
        await new Promise((r) => (a.readyState >= 1 ? r() : a.addEventListener('loadedmetadata', r, { once: true })));
        const slice = a.duration / n;
        a.currentTime = slice * i;
        setTimeout(() => a.pause(), (slice / pitch) * 1000);
      }
      await a.play();
      return;
    } catch { /* autoplay blocked etc → synth */ }
  }
  (synth[name] || (() => {}))(pitch);
}

function tone(type, f0, f1, dur, vol = 0.3, vibrato = 0) {
  const c = ac(), t = c.currentTime;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f1, t + dur);
  if (vibrato) {
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = vibrato; lg.gain.value = 25;
    lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + dur);
  }
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur);
}

const synth = {
  huss(pitch) {
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance('HUSS');
      u.pitch = Math.min(2, pitch); u.rate = 1.4; u.volume = 1;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }
    tone('sine', 90 * pitch, 40, 0.15, 0.6);
  },
  kazoo() { tone('sawtooth', 300, 500, 0.6, 0.15, 30); },
  airhorn() { for (const f of [466, 470, 474]) tone('square', f, f, 0.9, 0.08); },
};
