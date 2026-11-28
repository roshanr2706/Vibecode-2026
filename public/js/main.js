// Capsule Map — app wiring.
// Teammates: add your feature as a new clearly-labelled section below.
// Keep edits additive; don't reformat this file.
import { createMap, UBC } from './map.js';
import { createScene } from './scene3d.js';
import { createControls } from './controls.js';
import './huss.js'; // Task 5a: registers the /?huss test hook
import { createCapsule, listCapsules } from './api.js';
import { openCompose } from './compose.js';
import { renderMeter, showMeterJoke } from './meter.js';
import { startGags } from './gags.js';

// ---------- state ----------
const device = localStorage['cm.device'] || (localStorage['cm.device'] = crypto.randomUUID());
export const state = { pos: { ...UBC }, heading: 0, capsules: [], device };

// ---------- PWA ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// ---------- map + character + movement ----------
export const moveListeners = []; // other features: moveListeners.push((pos, heading) => …)
const map = await createMap('map');
map.keyboard.disable(); // WASD/arrows move the dude, not the map
const scene = createScene(map);
scene.setPlayer(state.pos, 0);

const controls = createControls({
  start: state.pos,
  getBearing: () => map.getBearing(),
  onMove(pos, heading) {
    state.pos = pos; state.heading = heading;
    scene.setPlayer(pos, heading);
    map.jumpTo({ center: [pos.lng, pos.lat] });
    for (const fn of moveListeners) fn(pos, heading);
  },
});

// GPS toggle button
const gpsBtn = document.getElementById('gps');
const paintGps = () => (gpsBtn.textContent = `📡 GPS: ${controls.gps ? 'on' : 'off'}`);
gpsBtn.addEventListener('click', () => { controls.setGps(!controls.gps); paintGps(); });
paintGps();

// ---------- toast helper (shared) ----------
export function toast(msg, ms = 2500) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), ms);
}

// Debug / teammate handle
window.cm = { map, scene, controls, state, toast };

// ---------- capsules, bury, meter, discovery ----------
const RANGE_M = 40;
const seen = new Set();
let snapshotAt = 0;
let refreshing;

function distanceMeters(a, b) {
  const radians = degrees => degrees * Math.PI / 180;
  const deltaLat = radians(b.lat - a.lat);
  const deltaLng = radians(b.lng - a.lng);
  const h = Math.sin(deltaLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(deltaLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function checkDiscovery() {
  const inRange = state.capsules.filter(capsule => distanceMeters(state.pos, capsule) <= RANGE_M);
  renderMeter(inRange.length);

  let discovered = false;
  for (const capsule of inRange) {
    if (capsule.locked || seen.has(capsule.id)) continue;
    seen.add(capsule.id);
    discovered = true;
  }
  if (discovered) toast('📦 a capsule from the past smells you');
}

function paintCapsules() {
  const elapsed = performance.now() - snapshotAt;
  // Only the API can confirm an unlock and return its notes.
  scene.setCapsules(state.capsules.map(capsule => capsule.locked
    ? { ...capsule, msLeft: Math.max(0, capsule.msLeft - elapsed) }
    : capsule));
}

function refresh() {
  refreshing ??= listCapsules()
    .then(capsules => {
      state.capsules = capsules;
      snapshotAt = performance.now();
      paintCapsules();
      checkDiscovery();
    })
    .catch(error => console.warn('capsule refresh failed', error))
    .finally(() => { refreshing = null; });
  return refreshing;
}

const bury = document.getElementById('bury');
bury.addEventListener('click', async () => {
  bury.disabled = true;
  try {
    const result = await openCompose({
      title: '🪦 bury a capsule',
      onSubmit: draft => createCapsule({ ...state.pos, owner: device, ...draft }),
    });
    if (result) {
      // Any poll already in flight may have read before the capsule was buried.
      await refreshing;
      await refresh();
    }
  } finally {
    bury.disabled = false;
  }
});

scene.onCapsuleTap(capsule => {
  if (capsule.locked && distanceMeters(state.pos, capsule) <= RANGE_M) {
    toast('🥚 incubating… or never');
  }
});
moveListeners.push(checkDiscovery);
checkDiscovery();
refresh();
setInterval(refresh, 3000);
setInterval(() => {
  if (state.capsules.some(capsule => capsule.locked)) paintCapsules();
}, 1000);

// ---------- Task 6b: useless gags ----------
startGags({
  map,
  scene,
  meter: showMeterJoke,
  setClock: (s) => (document.getElementById('clock').textContent = s),
});
