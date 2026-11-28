// Capsule Map — app wiring.
// Teammates: add your feature as a new clearly-labelled section below.
// Keep edits additive; don't reformat this file.
import { createMap, UBC } from './map.js';
import { createScene } from './scene3d.js';
import { createControls } from './controls.js';
import './huss.js'; // Task 5a: registers the /?huss test hook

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

// ---------- Task 4+: capsules, bury, meter, discovery go below ----------

// ---------- Task 6b: useless gags ----------
// When Task 4 lands, pass meter: { render: renderMeter, count: () => <in-range count> }
import { startGags } from './gags.js';
startGags({ map, scene, meter: null, setClock: (s) => (document.getElementById('clock').textContent = s) });
