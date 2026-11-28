// Walk up to a building → it plays a random clip at you.
// Uses the building label points (one per building). Fires once when you get
// within NEAR_M of a building; that building re-arms after you walk LEAVE_M away.
// Never overlaps itself, and won't play the same clip twice in a row.
const CLIPS = ['bldg-ace', 'bldg-2', 'bldg-3', 'bldg-4', 'bldg-5', 'bldg-6', 'bldg-7', 'bldg-bank'];
const NEAR_M = 30;
const LEAVE_M = 60;
const COOLDOWN_MS = 3000; // gap after a clip ends before another can start

const metres = (a, b) => {
  const dN = (b.lat - a.lat) * 111320;
  const dE = (b.lng - a.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dE, dN);
};

export function startBuildingAudio({ url = '/ubc-building-labels.geojson' } = {}) {
  let buildings = [];
  fetch(url)
    .then((r) => r.json())
    .then((gj) => {
      buildings = gj.features.map((f) => ({
        id: f.properties.buildingId,
        name: f.properties.name,
        lng: f.geometry.coordinates[0],
        lat: f.geometry.coordinates[1],
      }));
    })
    .catch((e) => console.warn('building audio: no labels', e));

  const armed = new Map(); // id -> false while you're still near it after it played
  let playing = null;
  let readyAt = 0;
  let lastClip = null;

  function playRandom() {
    const pool = CLIPS.filter((c) => c !== lastClip);
    const clip = pool[Math.floor(Math.random() * pool.length)];
    lastClip = clip;
    const a = new Audio(`/sfx/${clip}.mp3`);
    playing = a;
    const done = () => {
      if (playing === a) playing = null;
      readyAt = performance.now() + COOLDOWN_MS;
    };
    a.addEventListener('ended', done, { once: true });
    a.addEventListener('error', done, { once: true });
    a.play().catch(done); // autoplay blocked before first interaction: just skip
    return clip;
  }

  function onMove(pos) {
    let nearest = null, best = Infinity;
    for (const b of buildings) {
      const d = metres(pos, b);
      if (d > LEAVE_M) { armed.delete(b.id); continue; }
      if (d <= NEAR_M && d < best && !armed.has(b.id)) { nearest = b; best = d; }
    }
    if (!nearest || playing || performance.now() < readyAt) return null;
    armed.set(nearest.id, false);
    return { building: nearest.name, clip: playRandom() };
  }

  return { onMove, get playing() { return !!playing; } };
}
