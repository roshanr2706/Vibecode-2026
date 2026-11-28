// Demo seed: buries capsules around UBC so the map isn't empty for judging.
//   node scripts/seed.js            # add seed capsules (server must be running)
//   node scripts/seed.js --reset    # wipe data/capsules.json first
// BASE_URL defaults to http://localhost:3000.
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const SPAWN = { lat: 49.2606, lng: -123.2460 }; // where the dude starts
const mPerLng = 111320 * Math.cos((SPAWN.lat * Math.PI) / 180);
const near = (north, east) => ({ lat: SPAWN.lat + north / 111320, lng: SPAWN.lng + east / mPerLng });

const CAPSULES = [
  // A cluster of 3 just north of spawn -> the server spawns a year-2087 junk capsule here.
  { ...near(55, 0), text: 'dear future me: did you ever finish that assignment. no? cool.' },
  { ...near(62, 12), text: 'i buried this capsule instead of going to my 8am' },
  { ...near(48, -10), text: 'if you are reading this, the pigeons have won' },
  // A couple a short walk away.
  { ...near(-70, 60), text: 'free hat inside (there is no hat)' },
  { ...near(20, -120), text: 'this spot smells like 2019' },
  // Campus landmarks for the GPS crowd.
  { lat: 49.2666, lng: -123.2499, text: 'the Nest, 2026. hungry. still hungry.' },
  { lat: 49.2694, lng: -123.2560, text: 'Rose Garden capsule: the roses were mid' },
  { lat: 49.2612, lng: -123.2489, text: 'DMP 310: we vibe coded this in 2 hours. HUSS.' },
];

if (process.argv.includes('--reset')) {
  fs.rmSync('data/capsules.json', { force: true });
  console.log('wiped data/capsules.json');
}

let ok = 0;
for (const [i, c] of CAPSULES.entries()) {
  const res = await fetch(`${BASE}/api/capsules`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...c, owner: `seed-${i}` }),
  }).catch((e) => ({ ok: false, status: e.message }));
  if (res.ok) ok++;
  else console.error(`capsule ${i} failed: ${res.status}`);
}
console.log(`buried ${ok}/${CAPSULES.length} capsules at ${BASE} (they unlock in 20-60 s)`);
process.exit(ok === CAPSULES.length ? 0 : 1);
