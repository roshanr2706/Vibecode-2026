// Task 15: found a capsule? the dude dances to one of the building clips.
const CLIPS = ['bldg-2', 'bldg-3', 'bldg-4', 'bldg-5', 'bldg-6', 'bldg-7', 'bldg-bank'];
const MAX_MS = 10000; // long clips get cut off so the dance doesn't take over
const LINES = {
  disco: '🕺 disco mode. the capsule demanded it.',
  wiggle: '💃 the wiggle. scientifically proven to open capsules.',
  spin: '🌀 spinning with joy. and slight nausea.',
  robot: '🤖 doing the robot. beep boop, capsule found.',
};

let current = null;
export function stopDanceParty() {
  if (!current) return;
  const a = current; current = null;
  clearTimeout(a._cut); a.pause();
}
export function danceParty({ scene, toast }) {
  if (current) return;
  const clip = CLIPS[Math.floor(Math.random() * CLIPS.length)];
  const audio = new Audio(`/sfx/${clip}.mp3`);
  const end = () => {
    if (current !== audio) return;
    clearTimeout(audio._cut);
    audio.pause();
    scene.stopDance();
    current = null;
  };
  current = audio;
  const start = (ms) => {
    const style = scene.dance(ms);
    setTimeout(() => toast(LINES[style]), 1800); // after the "capsule smells you" toast
    audio._cut = setTimeout(end, ms);
  };
  audio.addEventListener('loadedmetadata', () => start(Math.min(MAX_MS, audio.duration * 1000)), { once: true });
  audio.addEventListener('ended', end, { once: true });
  audio.addEventListener('error', () => { if (current === audio) { current = null; start(4000); } }, { once: true });
  // autoplay blocked (no tap yet): dance in silence
  audio.play().catch(() => {});
}
