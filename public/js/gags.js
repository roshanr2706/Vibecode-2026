// Useless gags. Add ?fast to the URL to make every gag fire 10x more often.
// meter (optional, wired by Task 4): { render(count, opts), count() } where
// render is meter.js's renderMeter and count() returns the real in-range count.
const FAST = new URLSearchParams(location.search).has('fast');
const every = (ms, fn) => setInterval(fn, FAST ? ms / 10 : ms);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const NAMES = ['Big Rectangle', 'The Lesser Nest', 'Probably Physics', 'Concrete Opinion',
  'Library?', 'Building (Derogatory)', 'Where Dreams Go To Study'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function firstCoord(geom) {
  let c = geom?.coordinates;
  while (Array.isArray(c) && Array.isArray(c[0])) c = c[0];
  return Array.isArray(c) && c.length >= 2 ? c : null;
}

export function startGags({ map, scene, meter, setClock }) {
  // clock: approximately <some weekday>
  const rollClock = () => setClock(`approximately ${pick(DAYS)}`);
  rollClock();
  every(10000, rollClock);

  // meter lies (only once Task 4's meter exists)
  if (meter) {
    every(25000, () => {
      meter.render(9999, { lie: true });
      setTimeout(() => {
        const el = document.getElementById('meter');
        if (el) el.textContent = 'jk';
        setTimeout(() => meter.render(meter.count()), 1000);
      }, 1500);
    });
  }

  // building renames
  every(15000, () => {
    const feats = map.queryRenderedFeatures({ layers: ['goofy-buildings'] });
    const at = feats.length && firstCoord(pick(feats).geometry);
    if (!at) return;
    const el = document.createElement('div');
    el.className = 'cap-label gag-name';
    el.textContent = pick(NAMES);
    const marker = new maplibregl.Marker({ element: el }).setLngLat(at).addTo(map);
    setTimeout(() => marker.remove(), 10000);
  });

  // the dude trips over nothing
  every(40000, () => scene.trip());

  // it rains ducks
  every(60000, () => scene.duckRain());

  // buildings dance
  setInterval(() => {
    const t = performance.now() / 1000;
    map.setPaintProperty('goofy-buildings', 'fill-extrusion-height',
      ['*', ['coalesce', ['get', 'render_height'], 10], 1 + 0.15 * Math.sin(t * 2)]);
  }, 250);
}
