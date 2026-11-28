// Capsule Map — app wiring.
// Teammates: add your feature as a new clearly-labelled section below.
// Keep edits additive; don't reformat this file.
import { createMap, UBC } from './map.js';
import { createScene } from './scene3d.js';
import { createControls } from './controls.js';
import { hussOpen } from './huss.js'; // also registers the /?huss test hook
import { openCapsuleRequest, createCapsule, listCapsules, addNote, voteNote } from './api.js';
import { showCapsule } from './capsuleView.js';
import { play } from './sfx.js';
import { openCompose } from './compose.js';
import { renderMeter, showMeterJoke } from './meter.js';
import { startGags } from './gags.js';

// ---------- state ----------
// crypto.randomUUID only exists on https/localhost; plain-http LAN demos need a fallback.
const uuid = () => crypto.randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = crypto.getRandomValues(new Uint8Array(1))[0] % 16;
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
const device = localStorage['cm.device'] || (localStorage['cm.device'] = uuid());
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
const RANGE_M = 40;   // close enough to open
const VIEW_M = 60;    // capsules further than this aren't drawn on the map
const RADAR_M = 300;  // the meter (radar) senses capsules this far away
const radarHint = document.createElement('div'); // filled by paintRadarHint (bottom of file)
radarHint.className = 'goofy-chip mt-1 text-center text-xs hidden';
document.getElementById('meter').append(radarHint);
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
  const onRadar = state.capsules.filter(capsule => distanceMeters(state.pos, capsule) <= RADAR_M);
  renderMeter(onRadar.length);
  paintRadarHint();
  if (visibleKey() !== paintedKey) paintCapsules(); // walked into / out of view of a capsule

  let discovered = false;
  for (const capsule of inRange) {
    if (capsule.locked || capsule.archived || seen.has(capsule.id)) continue;
    seen.add(capsule.id);
    discovered = true;
  }
  if (discovered) {
    toast('📦 a capsule from the past smells you');
    danceParty({ scene, toast }); // Task 15
  }
}

// Only capsules within VIEW_M are drawn; the radar handles the rest.
const visibleCapsules = () => state.capsules.filter(capsule => distanceMeters(state.pos, capsule) <= VIEW_M);
const visibleKey = () => visibleCapsules().map(c => c.id).join();
let paintedKey = '';

function paintCapsules() {
  const elapsed = performance.now() - snapshotAt;
  paintedKey = visibleKey();
  // Only the API can confirm an unlock and return its notes.
  scene.setCapsules(visibleCapsules().map(capsule => capsule.locked || capsule.archived
    ? { ...capsule,
        msLeft: Math.max(0, capsule.msLeft - elapsed),
        archivedMsLeft: Math.max(0, capsule.archivedMsLeft - elapsed) }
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
const receipt = document.getElementById('soil-receipt');
let receiptTimer;
bury.addEventListener('click', async () => {
  bury.disabled = true;
  try {
    const result = await openCompose({
      title: '🪦 bury a capsule',
      onSubmit: draft => createCapsule({ ...state.pos, owner: device, ...draft }),
    });
    if (result) {
      play('kazoo');
      receipt.hidden = false;
      clearTimeout(receiptTimer);
      receiptTimer = setTimeout(() => { receipt.hidden = true; }, 3200);
      // Any poll already in flight may have read before the capsule was buried.
      await refreshing;
      await refresh();
    }
  } finally {
    bury.disabled = false;
  }
});

// ---------- Task 5b: open capsules (HUSS, notes, votes, paradox) ----------
state.opened = []; // capsule ids opened this session (Task 7 recap)
const junkVoted = new Set(); // junk is read-only on the server; votes are local only
let opening = false;

function viewCapsule(capsule, onClose) {
  const junk = capsule.id.startsWith('junk-');
  showCapsule(capsule, {
    device,
    side: Boolean(onClose), onClose,
    async onAdd() {
      if (junk) throw new Error('the future is read-only. sorry.');
      let updated = null;
      await openCompose({
        title: 'leave something',
        onSubmit: async draft => { updated = await addNote(capsule.id, { author: device, ...draft }); },
      });
      if (updated) refresh();
      return updated;
    },
    async onVote(noteId, delta) {
      if (!junk) return voteNote(capsule.id, noteId, device, delta);
      const note = capsule.notes.find(n => n.id === noteId);
      if (junkVoted.has(noteId)) return { votes: note.votes, counted: false };
      junkVoted.add(noteId);
      return { votes: note.votes + delta, counted: true };
    },
  });
}

async function timeParadox() {
  const overlay = document.getElementById('overlay');
  document.body.classList.add('flip');
  scene.panic();
  play('airhorn');
  overlay.innerHTML = '<div class="absolute inset-0 grid place-items-center bg-red-500/70"><div class="goofy-chip text-4xl slam">⚠️ TIME PARADOX ⚠️</div></div>';
  overlay.classList.remove('hidden');
  await new Promise(r => setTimeout(r, 2000));
  overlay.innerHTML = '';
  overlay.classList.add('hidden');
  document.body.classList.remove('flip');
}

scene.onCapsuleTap(capsule => {
  if (opening) return;
  if (distanceMeters(state.pos, capsule) > RANGE_M) return toast('too far. walk. with legs.');
  if (capsule.locked) return toast('🥚 incubating… or never');
  if (capsule.archived) return toast(archivedLine(capsule.archivedMsLeft));
  return openCapsule(capsule);
});

async function openCapsule(capsule) {
  if (opening) return;
  opening = true;
  try {
    // Claim the open first: it archives the capsule for everyone for 5 min and
    // returns its full notes (with photos). Someone else got there first -> 423.
    let full;
    try {
      full = await openCapsuleRequest(capsule.id);
    } catch (e) {
      if (e.status === 423) { toast(archivedLine(capsule.archivedMsLeft)); refresh(); return; }
      if (e.status === 403) return toast('🥚 incubating… or never');
      full = capsule; // network trouble: show what we have
    }
    refresh(); // everyone's map now shows it archived
    if (capsule.owner === device) await timeParadox();
    else await hussOpen();
    capsule = full;
    if (capsule.owner !== device && !state.opened.includes(capsule.id)) recordOpened(capsule); // Task 7: hat + recap card
    if (!state.opened.includes(capsule.id)) state.opened.push(capsule.id);
    await blowOpen();
    stopDanceParty();
    viewCapsule(capsule, startParty({ scene })); // notes on the right, dancing dude on the left
  } finally {
    opening = false;
  }
}
moveListeners.push(checkDiscovery);
checkDiscovery();
refresh();
setInterval(refresh, 3000);
setInterval(() => {
  if (state.capsules.some(capsule => capsule.locked || capsule.archived)) paintCapsules();
}, 1000);

// ---------- Task 6b: useless gags ----------
startGags({
  map,
  scene,
  meter: showMeterJoke,
  setClock: (s) => (document.getElementById('clock').textContent = s),
  onScooterHit: scooterBonk,
});
function scooterBonk() { // Task 10
  navigator.vibrate?.([60, 40, 200]);
  play('airhorn');
  toast(pick([
    '🛴 BONK. hit and run. classic.',
    '🛴 a scooter. on the sidewalk. again.',
    '🛴 they said "sorry" in a way that meant "not sorry".',
    '🛴 you have been scootered.',
    '🛴 lie there for a bit. it builds character.',
  ]));
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

// ---------- Task 7: hats + day log + rewind recap ----------
// recordOpened(capsule) is called by the 5b tap handler after a non-paradox HUSS open.
import { playRecap } from './recap.js';
const today = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
const loadDay = () => {
  try {
    const d = JSON.parse(localStorage['cm.day'] || 'null');
    if (d && d.date === today()) return d;
  } catch {}
  return { date: today(), trail: [], opened: [] };
};
const day = loadDay();
const saveDay = () => {
  try { localStorage['cm.day'] = JSON.stringify(day); }
  catch { // quota: drop old photos, keep the route
    day.opened.forEach((o, i) => { if (i < day.opened.length - 3) o.photo = null; });
    try { localStorage['cm.day'] = JSON.stringify(day); } catch {}
  }
};

const hatCount = Math.min(30, Number(localStorage['cm.hats']) || 0);
for (let i = 0; i < hatCount; i++) scene.addHat();

moveListeners.push((pos) => {
  const last = day.trail.at(-1);
  if (last && distanceMeters(last, pos) < 5) return;
  day.trail.push({ lng: pos.lng, lat: pos.lat, t: Date.now() });
  if (day.trail.length > 2000) day.trail.splice(0, day.trail.length - 2000);
  saveDay();
});

export function recordOpened(capsule) {
  const note = capsule.notes?.find((n) => n.photo) || capsule.notes?.[0] || {};
  day.opened.push({ id: capsule.id, text: note.text ?? null, photo: note.photo ?? null, t: Date.now() });
  saveDay();
  scene.addHat();
  localStorage['cm.hats'] = String((Number(localStorage['cm.hats']) || 0) + 1);
  toast('🎩 new hat. you look worse.');
}
window.cm.recordOpened = recordOpened;

const myDay = document.getElementById('myday');
myDay.addEventListener('click', async () => {
  if (day.trail.length < 2) return toast('you have not lived yet today. walk somewhere.');
  myDay.disabled = true;
  try {
    const { blob, ext } = await playRecap({ map, scene, trail: day.trail, opened: day.opened });
    scene.setPlayer(state.pos, state.heading);
    map.jumpTo({ center: [state.pos.lng, state.pos.lat] });
    if (blob?.size) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `my-day.${ext}`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast('📼 saved my-day. a masterpiece.');
    } else toast('your browser refused to remember today');
  } finally { myDay.disabled = false; }
});

// ---------- building proximity audio ----------
import { startBuildingAudio } from './buildingAudio.js';
const buildingAudio = startBuildingAudio();
moveListeners.push((pos) => buildingAudio.onMove(pos));
window.cm.buildingAudio = buildingAudio;

// ---------- Task 11: Uncle Dale ----------
import { startNpc } from './npc.js';
const dale = startNpc({
  map, scene, toast,
  getPos: () => state.pos,
  // any opened capsule from anywhere on campus, mine excluded (no paradox from a gift)
  getGift: () => pick(state.capsules.filter(c => !c.locked && !c.archived && c.owner !== device)) ?? null,
  onGift: openCapsule,
});
moveListeners.push(dale.onMove);
window.cm.dale = dale;

// ---------- Task 12: weather ----------
import { startWeather } from './weather.js';
window.cm.weather = startWeather({ scene, toast });

// ---------- Task 13: debug panel ----------
import { startDebug } from './debug.js';
import { DALE } from './npc.js';
startDebug({
  controls, toast, dale, dalePos: DALE,
  weather: window.cm.weather,
  getPos: () => state.pos,
  async spawnCapsule(pos) {
    const r = await fetch('/api/debug/capsule', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pos),
    });
    if (!r.ok) throw new Error(`server said ${r.status}`);
    await refreshing; await refresh();
  },
  events: {
    '🛴 scooter hit': () => scene.scooterHit(scooterBonk),
    '🦆 duck rain': () => scene.duckRain(),
    '🤸 trip': () => scene.trip(),
    '😱 panic': () => scene.panic(),
    '📈 meter lie': () => showMeterJoke(),
    '🔔 grade notification': () => gradeNotification({ toast }),
    '💃 dance': () => danceParty({ scene, toast }),
    '⚡ lightning': () => { const was = window.cm.weather.kind; window.cm.weather.set('storm'); setTimeout(() => window.cm.weather.set(was), 6000); },
  },
});

// ---------- Tasks 14, 15: fake grade notifications + capsule dance ----------
import { startGradeNotifications, gradeNotification } from './notify.js';
import { danceParty } from './dance.js';
startGradeNotifications({ toast });

// ---------- capsule party: blow-open + dance while reading ----------
import { blowOpen, startParty } from './party.js';
import { stopDanceParty } from './dance.js';

// ---------- archived capsules ----------
function archivedLine(ms = 0) {
  const s = Math.ceil(ms / 1000);
  return `🗄️ archived. someone just read this one. back in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- radar hint: nearest openable capsule out of sight ----------
function paintRadarHint() {
  let best = null, bestD = Infinity;
  for (const c of state.capsules) {
    if (c.locked || c.archived) continue;
    const d = distanceMeters(state.pos, c);
    if (d <= RADAR_M && d < bestD) { best = c; bestD = d; }
  }
  radarHint.classList.toggle('hidden', !best);
  if (!best) return;
  if (bestD <= VIEW_M) { radarHint.textContent = '👀 one is in sight!'; return; }
  const dN = (best.lat - state.pos.lat) * 111320;
  const dE = (best.lng - state.pos.lng) * 111320 * Math.cos((state.pos.lat * Math.PI) / 180);
  const angle = (Math.atan2(dE, dN) * 180) / Math.PI - map.getBearing(); // screen-relative
  radarHint.innerHTML = `📡 nearest ${Math.round(bestD / 5) * 5} m <span style="display:inline-block;transform:rotate(${angle.toFixed(0)}deg)">⬆</span>`;
}
map.on('rotate', paintRadarHint);
paintRadarHint();

// ---------- other players ----------
import { startPlayers } from './players.js';
startPlayers({ map, scene, getPos: () => state.pos, getHeading: () => state.heading, device });
