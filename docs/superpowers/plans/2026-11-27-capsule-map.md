# Capsule Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Multiple agents/people work on this at once.** Before touching code, read
> **Team Workflow** and claim exactly one task on the **Task Board**. Never work
> on a task you haven't claimed with a pushed commit.

**Goal:** A goofy mobile-first PWA where you bury photo/message time capsules on a 3D UBC map, they unlock after a random delay, and passers-by open them with HUSS HUSS HUSS, add notes and upvote.

**Architecture:** Express server holds capsules in a JSON file and serves a static, no-build-step front end from `public/`. Pure capsule logic lives in `lib/` (unit-tested with `node:test`). Front end: MapLibre GL 3D map (OpenFreeMap tiles, extruded buildings) + a three.js custom layer for character, capsules and ducks; ES modules via CDN import map.

**Tech Stack:** Node 20+ (installed: 24), Express 4, `node:test`, MapLibre GL JS 4.7 (unpkg CDN), three.js 0.160 (unpkg CDN), Tailwind Play CDN.

**Spec:** `docs/superpowers/specs/2026-11-27-capsule-map-design.md`

**Deadline:** coding ends 20:00. Tasks are ordered so every commit is demoable; cut from the end. Target finish times are in each task heading.

## Team Workflow (humans and agents — follow exactly)

Several people/agents build in parallel. The **Task Board** below is the single
source of truth for who is doing what. `main` must always run (`npm start`) and
pass `npm test`.

**1. Claim a task** (a commit on `main`, pushed before any code):
```bash
git switch main && git pull --rebase origin main
# check the board: task must be ⬜ and all its "Needs" must be ✅
# edit its row: ⬜ todo  ->  🟡 <your-name>
git commit -am "claim: task <N> (<your-name>)"
git push origin main
```
If the push is rejected: `git pull --rebase origin main`, re-check the board.
If someone else claimed it first, undo your edit and pick another task.

**2. Build on a branch:**
```bash
git switch -c task/<N>-<slug>        # e.g. task/3-map
# ...follow the task's steps; commit at each "Commit" step...
git push -u origin task/<N>-<slug>
```
Touch only the files listed in your task. If you must edit a shared file
(`public/js/main.js`, `public/index.html`, `server.js`), keep the change small
and additive (new function / new block), never reformat the file.

**3. Merge into `main`:**
```bash
git switch task/<N>-<slug> && git pull --rebase origin main   # resolve conflicts here
npm test                                                       # must PASS
git switch main && git pull --rebase origin main
git merge --no-ff task/<N>-<slug> -m "merge: task <N> <slug>"
npm test && git push origin main
```

**4. Mark it done** (separate commit on `main`):
```bash
# edit its row: 🟡 <your-name>  ->  ✅ <your-name>
git commit -am "done: task <N>"
git push origin main
git branch -d task/<N>-<slug> && git push origin --delete task/<N>-<slug>
```
Then go back to step 1 and claim the next task whose "Needs" are all ✅.

## Task Board

| # | Task | Needs | Status |
|---|------|-------|--------|
| 1 | Capsule logic + JSON store | — | ✅ Claude (shinnosuke) |
| 2 | Express API | 1 | ✅ Claude (shinnosuke) |
| 3 | PWA shell + 3D UBC map + character + movement | — | ✅ Claude (roshan) |
| 4 | Bury capsules + range meter + discovery | 2, 3 | ✅ Codex (roshan) |
| 5a | Sounds + HUSS overlay (`sfx.js`, `huss.js` only — standalone, test via a temp button) | — | ✅ Claude (roshan) |
| 5b | Capsule view, upvotes, paradox, wiring (rest of Task 5) | 4, 5a | ✅ Claude (shinnosuke) |
| 6a | Year-2087 junk (`lib/junk.js`, test, `server.js` wiring — Task 6 Steps 1–4) | 2 | ✅ Claude (shinnosuke) |
| 6b | Useless gags (`gags.js` + scene trip/duckRain — Task 6 Steps 5–9) | 3 (meter bit needs 4) | ✅ Claude (shinnosuke) |
| 7 | Hats + rewind recap | 5b | ✅ Claude (roshan) |
| 8 | Demo prep + README + submit | everything you're shipping | ✅ Claude (roshan) — submit link still to do |
| 9 | Lime scooters: ride for speed, helmet while riding (`scooters.js`, scene3d scooter/helmet) | 3 | ❌ cut (GPS game: walking only) |
| 10 | Scooter hit-and-runs: random e-scooter riders knock you down (`scene3d` rider + `gags.js`) | 3 | ✅ Claude (shinnosuke) |
| 11 | Uncle Dale NPC at 49.267775,-123.247888: wise quotes + random capsule (`npc.js`, `scene3d` model) | 5b | ✅ Claude (shinnosuke) |
| 12 | Weather: real UBC weather (Open-Meteo) or tap to cycle; rain/snow/sun/clouds/fog/storm (`weather.js`, `scene3d` particles) | 3 | ✅ Claude (shinnosuke) |
| 13 | Debug panel: speed, weather, spawn unlocked capsules, trigger events, restock Uncle Dale (`debug.js`, `/api/debug/capsule`) | 11, 12 | ✅ Claude (shinnosuke) |
| 14 | Fake "Midterm grade released" push notification, iOS/Android style by platform (`notify.js`) | — | 🟡 Claude (shinnosuke) |
| 15 | Dance to a random building clip when you find a capsule (`dance.js`, `scene3d` dance) | 4 | 🟡 Claude (shinnosuke) |

**Suggested start for a team of 4:** person A → 1 then 2 then 6a; person B → 3 then 4;
person C → 5a then 6b; person D → help B on 3 (character model in `scene3d.js`),
then 5b, then 7. Anyone finishing early takes 8 at 19:45.

Status legend: ⬜ todo · 🟡 claimed (name) · ✅ done (name) · ❌ cut

## Global Constraints

- Theme is plain time; no Back to the Future references anywhere in copy.
- Character is an original blocky "town dude" built from three.js boxes; no Roblox assets.
- Map centre UBC: `[-123.2460, 49.2606]` (lng, lat). Range = 40 m. Unlock delay = random 20–60 s.
- A note needs text or photo (at least one). Photos: client-compressed JPEG, max 800 px side, quality 0.7; server JSON body limit 2 MB.
- One vote per device per note; device id = `crypto.randomUUID()` stored in `localStorage['cm.device']`.
- Font: `"Comic Sans MS", "Comic Neue", cursive` everywhere.
- HUSS sound: `public/sfx/huss.mp3` if present, else `speechSynthesis` "HUSS" + WebAudio thud. Same pattern for `kazoo.mp3`, `airhorn.mp3`.
- Must be fully playable by WASD/joystick with GPS denied (indoor demo).
- No API keys, no accounts.

## Review Focus

- Note with neither text nor photo → server 400, client keeps compose open with a goofy error. (Task 1 test, Task 2 test, Task 4 verify)
- Opening a capsule that is still locked → server 403, client shows "🥚 incubating… or never". (Task 2 test, Task 4 verify)
- Same device votes twice → second vote ignored (count unchanged). (Task 1 test, Task 2 test, Task 5 verify)
- GPS denied/unavailable → joystick still moves character, no crash. (Task 3 verify)
- Opening your own capsule → TIME PARADOX gag instead of normal open (notes still shown after). (Task 5 verify)

## File Map

| File | Responsibility |
|---|---|
| `package.json` | scripts, `"type":"module"`, express dep |
| `lib/capsules.js` | pure capsule/note/vote/distance logic |
| `lib/store.js` | JSON file load/save |
| `lib/junk.js` | year-2087 junk capsules for busy spots |
| `server.js` | Express app + API + static |
| `test/*.test.js` | node:test suites |
| `public/index.html` | PWA shell, import map, HUD markup |
| `public/manifest.webmanifest`, `public/sw.js`, `public/icon.svg` | installable PWA |
| `public/css/goofy.css` | Comic Sans, shake/slam animations, dodging button |
| `public/js/main.js` | app state, wiring, polling |
| `public/js/map.js` | MapLibre 3D UBC map |
| `public/js/scene3d.js` | three.js custom layer: character, capsules, hats, ducks |
| `public/js/controls.js` | WASD, joystick, GPS |
| `public/js/api.js` | fetch wrappers |
| `public/js/compose.js` | photo/message composer |
| `public/js/meter.js` | range meter |
| `public/js/sfx.js` | sounds with synth fallbacks |
| `public/js/huss.js` | HUSS×3 opening overlay |
| `public/js/capsuleView.js` | notes list, votes, crown, add yours |
| `public/js/gags.js` | useless gags |
| `public/js/recap.js` | rewind recap + webm recording |

---

### Task 1: Capsule logic + JSON store (→ 18:40)

**Files:**
- Create: `package.json`, `.gitignore`, `lib/capsules.js`, `lib/store.js`, `test/capsules.test.js`, `test/store.test.js`

**Interfaces:**
- Produces (`lib/capsules.js`, all pure, `now` in ms):
  - `RANGE_M = 40`, `MIN_DELAY_MS = 20000`, `MAX_DELAY_MS = 60000`
  - `distanceMeters(a:{lat,lng}, b:{lat,lng}) -> number` (haversine, R = 6371000)
  - `makeNote({author,text,photo}, now) -> Note`; throws `Error('empty')` if both `text` (trimmed) and `photo` are falsy. `Note = {id, author, text: string|null, photo: string|null, votes: 0, voters: [], createdAt: now}`
  - `makeCapsule({lat,lng,owner,text,photo}, now, rand=Math.random) -> Capsule`; `Capsule = {id, lat, lng, owner, createdAt: now, unlockAt: now + MIN_DELAY_MS + Math.round(rand()*(MAX_DELAY_MS-MIN_DELAY_MS)), notes: [makeNote({author:owner,text,photo}, now)]}`
  - `isUnlocked(capsule, now) -> boolean` (`now >= unlockAt`)
  - `vote(note, device, delta) -> boolean` — throws `Error('bad delta')` unless delta ∈ {1,3}; returns false and changes nothing if device already in `voters`
  - `nearby(capsules, pos, radius=RANGE_M) -> Capsule[]`
  - `publicView(capsule, now) -> object` — copy without `voters` on notes, plus `locked`, `msLeft = max(0, unlockAt-now)`; if locked, `notes: []` and `noteCount` = real count
- Produces (`lib/store.js`): `load(path) -> Capsule[]` (missing file → `[]`), `save(path, capsules) -> void` (mkdir -p parent, write `path + '.tmp'`, rename)

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "capsule-map",
  "version": "0.1.0",
  "type": "module",
  "scripts": { "start": "node server.js", "test": "node --test" },
  "dependencies": {}
}
```

- [ ] **Step 2: Create `.gitignore`** with lines `node_modules/`, `data/`, `.env`.

- [ ] **Step 3: Write failing tests `test/capsules.test.js`**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, makeNote, makeCapsule, isUnlocked, vote, nearby, publicView } from '../lib/capsules.js';

const UBC = { lat: 49.2606, lng: -123.2460 };
const north = m => ({ lat: UBC.lat + m / 111320, lng: UBC.lng });

test('distance ~100 m north', () => {
  const d = distanceMeters(UBC, north(100));
  assert.ok(Math.abs(d - 100) < 2, `got ${d}`);
});

test('empty note throws', () => {
  assert.throws(() => makeNote({ author: 'a', text: '   ', photo: null }, 0), /empty/);
});

test('note with only photo or only text is fine', () => {
  assert.equal(makeNote({ author: 'a', photo: 'data:x' }, 0).text, null);
  assert.equal(makeNote({ author: 'a', text: 'hi' }, 0).photo, null);
});

test('unlock delay bounds', () => {
  const a = makeCapsule({ ...UBC, owner: 'o', text: 'x' }, 1000, () => 0);
  const b = makeCapsule({ ...UBC, owner: 'o', text: 'x' }, 1000, () => 1);
  assert.equal(a.unlockAt - a.createdAt, 20000);
  assert.equal(b.unlockAt - b.createdAt, 60000);
  assert.equal(a.notes.length, 1);
});

test('isUnlocked', () => {
  const c = makeCapsule({ ...UBC, owner: 'o', text: 'x' }, 0, () => 0);
  assert.equal(isUnlocked(c, 0), false);
  assert.equal(isUnlocked(c, 20000), true);
});

test('one vote per device, delta 3 allowed, bad delta throws', () => {
  const n = makeNote({ author: 'a', text: 'hi' }, 0);
  assert.equal(vote(n, 'd1', 1), true);
  assert.equal(vote(n, 'd1', 1), false);
  assert.equal(n.votes, 1);
  assert.equal(vote(n, 'd2', 3), true);
  assert.equal(n.votes, 4);
  assert.throws(() => vote(n, 'd3', 7), /bad delta/);
});

test('nearby uses 40 m', () => {
  const c30 = makeCapsule({ ...north(30), owner: 'o', text: 'x' }, 0);
  const c50 = makeCapsule({ ...north(50), owner: 'o', text: 'x' }, 0);
  assert.deepEqual(nearby([c30, c50], UBC).map(c => c.id), [c30.id]);
});

test('publicView hides notes while locked and strips voters', () => {
  const c = makeCapsule({ ...UBC, owner: 'o', text: 'x' }, 0, () => 0);
  const locked = publicView(c, 0);
  assert.equal(locked.locked, true);
  assert.equal(locked.notes.length, 0);
  assert.equal(locked.noteCount, 1);
  assert.equal(locked.msLeft, 20000);
  const open = publicView(c, 20000);
  assert.equal(open.notes.length, 1);
  assert.equal('voters' in open.notes[0], false);
});
```

- [ ] **Step 4: Write failing test `test/store.test.js`**: `load` on a missing path returns `[]`; `save` then `load` on `os.tmpdir()/cm-<random>/caps.json` round-trips `[{id:'a'}]`.

- [ ] **Step 5: Run** `npm test` — Expected: FAIL, `Cannot find module '../lib/capsules.js'`.

- [ ] **Step 6: Implement `lib/capsules.js`** per Interfaces (IDs via `crypto.randomUUID()` from `node:crypto`).

- [ ] **Step 7: Implement `lib/store.js`** per Interfaces (`node:fs` sync API is fine).

- [ ] **Step 8: Run** `npm test` — Expected: all tests PASS.

- [ ] **Step 9: Commit**

```bash
git add package.json .gitignore lib test
git commit -m "feat: capsule logic and JSON store"
```

### Task 2: Express API (→ 18:50)

**Files:**
- Create: `server.js`, `test/server.test.js`

**Interfaces:**
- Consumes: Task 1 exports.
- Produces: `export function createApp({ dataPath, now = Date.now })` → express app. Run directly (`import.meta.url === pathToFileURL(process.argv[1]).href`) it listens on `process.env.PORT || 3000` with `dataPath = 'data/capsules.json'` and logs `Capsule Map on http://localhost:<port>`.
  - `GET /api/capsules` → 200 `publicView[]` (Task 6 appends junk)
  - `POST /api/capsules` `{lat,lng,owner,text?,photo?}` → 201 publicView; 400 `{error:'empty'}`; 400 `{error:'bad position'}` if lat/lng not finite numbers
  - `POST /api/capsules/:id/notes` `{author,text?,photo?}` → 201 publicView; 404 `{error:'not found'}`; 403 `{error:'locked'}`; 400 `{error:'empty'}`
  - `POST /api/capsules/:id/notes/:noteId/vote` `{device,delta}` → 200 `{votes, counted}`; 400 `{error:'bad delta'}`; 404 unknown capsule/note
  - Static: `express.static('public')`.
  - Every write: `load` → mutate → `save`.

- [ ] **Step 1: Install Express**

Run: `npm i express@4`
Expected: `package.json` dependencies gains `express`.

- [ ] **Step 2: Write failing tests `test/server.test.js`**

```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { createApp } from '../server.js';

let server, base, dataPath, clock = 0;
before(async () => {
  dataPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cm-')), 'caps.json');
  const app = createApp({ dataPath, now: () => clock });
  server = app.listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('capsule lifecycle', async () => {
  let r = await post('/api/capsules', { lat: 49.26, lng: -123.246, owner: 'A' });
  assert.equal(r.status, 400);

  r = await post('/api/capsules', { lat: 49.26, lng: -123.246, owner: 'A', text: 'hello future' });
  assert.equal(r.status, 201);
  const cap = await r.json();
  assert.equal(cap.locked, true);

  r = await post(`/api/capsules/${cap.id}/notes`, { author: 'B', text: 'yo' });
  assert.equal(r.status, 403);

  clock = 60000;
  r = await post(`/api/capsules/${cap.id}/notes`, { author: 'B', text: 'yo' });
  assert.equal(r.status, 201);
  const opened = await r.json();
  assert.equal(opened.notes.length, 2);

  const noteId = opened.notes[0].id;
  r = await post(`/api/capsules/${cap.id}/notes/${noteId}/vote`, { device: 'B', delta: 1 });
  assert.deepEqual(await r.json(), { votes: 1, counted: true });
  r = await post(`/api/capsules/${cap.id}/notes/${noteId}/vote`, { device: 'B', delta: 1 });
  assert.deepEqual(await r.json(), { votes: 1, counted: false });
  r = await post(`/api/capsules/${cap.id}/notes/${noteId}/vote`, { device: 'C', delta: 7 });
  assert.equal(r.status, 400);

  r = await post('/api/capsules/nope/notes', { author: 'B', text: 'x' });
  assert.equal(r.status, 404);

  const list = await (await fetch(base + '/api/capsules')).json();
  assert.equal(list.length, 1);
});
```

- [ ] **Step 3: Run** `npm test` — Expected: FAIL, `Cannot find module '../server.js'`.

- [ ] **Step 4: Implement `server.js`** per Interfaces (`express.json({ limit: '2mb' })`; map thrown `Error('empty')`/`Error('bad delta')` to 400).

- [ ] **Step 5: Run** `npm test` — Expected: all PASS.

- [ ] **Step 6: Smoke** `npm start` → `curl localhost:3000/api/capsules` prints `[]`. Stop server.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json server.js test/server.test.js
git commit -m "feat: capsule API"
```

### Task 3: PWA shell + 3D UBC map + character + movement (→ 19:05)

**Files:**
- Create: `public/index.html`, `public/manifest.webmanifest`, `public/sw.js`, `public/icon.svg`, `public/css/goofy.css`, `public/js/main.js`, `public/js/map.js`, `public/js/scene3d.js`, `public/js/controls.js`

**Interfaces:**
- `map.js`: `export async function createMap(container) -> maplibregl.Map` — resolves on `load`.
- `scene3d.js`: `export function createScene(map) -> { setPlayer(lngLat:{lng,lat}, heading:number), setCapsules(capsules: publicView[]), addHat(color?:string), duckRain(), trip(), panic(), onCapsuleTap(cb) }`
- `controls.js`: `export function createControls({ start:{lng,lat}, onMove(lngLat, heading, source:'keys'|'stick'|'gps') }) -> { stop() }`
- `main.js`: `state = { pos, heading, capsules: [], device }`; exports nothing.

- [ ] **Step 1: Create `public/index.html`** — `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">`, `<link rel="manifest">`, `<meta name="theme-color" content="#ff4fd8">`, MapLibre CSS + JS from `https://unpkg.com/maplibre-gl@4.7.1/dist/`, Tailwind `https://cdn.tailwindcss.com`, import map `{"imports":{"three":"https://unpkg.com/three@0.160.0/build/three.module.js"}}`, `<div id="map" class="fixed inset-0">`, HUD containers: `#meter` (bottom-left), `#clock` (top-right), `#bury` button (bottom-centre, huge, "🪦 BURY A CAPSULE"), `#stick` joystick (bottom-right), `#myday` button (top-left, "⏪ My Day"), `#toast`, `#overlay`; `<script type="module" src="/js/main.js">`.

- [ ] **Step 2: Create `public/css/goofy.css`** — body font per constraints; `.wobble` (rotate ±3° 0.4s infinite), `.shake-1/2/3` (translate 4/10/20 px), `.slam` (scale 3→1 with rotate, 0.25s), `.flip` (`transform: rotate(180deg); transition: 0.6s`), clashing button style (lime bg, magenta 4px border, drop shadow `6px 6px 0 #000`).

- [ ] **Step 3: Create `public/manifest.webmanifest`** — `name: "Capsule Map"`, `short_name: "Capsules"`, `start_url: "/"`, `display: "standalone"`, `orientation: "portrait"`, `background_color: "#fff36b"`, `theme_color: "#ff4fd8"`, icon `/icon.svg` `sizes: "any"` `type: "image/svg+xml"`; plus `public/icon.svg` (a lopsided capsule emoji-style SVG).

- [ ] **Step 4: Create `public/sw.js`** — on install cache `['/', '/css/goofy.css', '/js/main.js', ...all js files]` under `cm-v1`; fetch: `/api/*` → network only; same-origin GET → cache-first, fallback network. Register in `main.js` with `navigator.serviceWorker?.register('/sw.js')`.

- [ ] **Step 5: Implement `map.js`** — `new maplibregl.Map({ container, style: 'https://tiles.openfreemap.org/styles/liberty', center: [-123.2460, 49.2606], zoom: 17.5, pitch: 60, bearing: -20, antialias: true, preserveDrawingBuffer: true })` (MapLibre v4 option; for recap recording); on load remove any existing `building-3d` / `building` layer visibility, then `addLayer({ id: 'goofy-buildings', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', paint: { 'fill-extrusion-color': ['match', ['%', ['to-number', ['id'], 0], 5], 0,'#ff9de2', 1,'#9dfcff', 2,'#fff36b', 3,'#b6ff9d', '#c9a6ff'], 'fill-extrusion-height': ['coalesce', ['get','render_height'], 10], 'fill-extrusion-base': ['coalesce', ['get','render_min_height'], 0], 'fill-extrusion-opacity': 0.9 } })`.

- [ ] **Step 6: Implement `scene3d.js`** — custom layer `{ id: 'three', type: 'custom', renderingMode: '3d', onAdd(map, gl), render(gl, matrix) }` following MapLibre's three.js example: scene + `THREE.PerspectiveCamera`, renderer sharing `map.getCanvas()` and `gl` with `autoClear = false`. Each object placed via `maplibregl.MercatorCoordinate.fromLngLat(lngLat, 0)` and scaled by `meterInMercatorCoordinateUnits()`. Character: group of `BoxGeometry` meshes — legs 0.4×0.9×0.4 (blue), torso 1×1×0.5 (yellow), arms 0.3×0.9×0.3 (yellow), head 0.8 cube (skin `#ffd27f`) with two black eye boxes; scaled ×6 so it reads at zoom 17.5. Waddle: legs/arms rotate `sin(t*10)*0.6`, body z-rotate `sin(t*10)*0.1` while moving. Capsules: `CapsuleGeometry(0.6, 1, 4, 8)` ×6, locked = grey with 🥚 HTML label via `maplibregl.Marker`, unlocked = rainbow `MeshNormalMaterial`, bob `sin(t*3)`. `map.triggerRepaint()` every frame. Tap detection: `map.on('click')` → nearest capsule within 25 px screen distance → `onCapsuleTap` callbacks.

- [ ] **Step 7: Implement `controls.js`** — keys W/A/S/D + arrows; joystick: 120 px circle, pointer drag gives vector; speed 6 m/s; integrate per `requestAnimationFrame` converting metres to degrees (`dLat = dy/111320`, `dLng = dx/(111320*cos(lat))`); `navigator.geolocation?.watchPosition(p => onMove(..., 'gps'), () => {}, { enableHighAccuracy: true })` — errors ignored.

- [ ] **Step 8: Implement `main.js` skeleton** — device id init, `createMap`, `createScene`, `createControls` → `scene.setPlayer` + `map.easeTo({ center: pos, duration: 200 })`.

- [ ] **Step 9: Verify** `npm start`, open `http://localhost:3000`: tilted 3D UBC with pastel buildings; blocky character visible and waddles when moving; WASD + joystick move it; camera follows; DevTools → Application shows manifest + active service worker; deny location permission → still moves; console clean.

- [ ] **Step 10: Fallback (only if Step 6 custom layer misbehaves)** — render three.js on a separate transparent `<canvas>` over the map, character fixed at screen centre; capsules become HTML markers. Note it in the commit.

- [ ] **Step 11: Commit**

```bash
git add public
git commit -m "feat: PWA shell, 3D UBC map, blocky character, movement"
```

### Task 4: Bury capsules + range meter + discovery (→ 19:15)

**Files:**
- Create: `public/js/api.js`, `public/js/compose.js`, `public/js/meter.js`
- Modify: `public/js/main.js`

**Interfaces:**
- `api.js`: `listCapsules() -> Promise<publicView[]>`, `createCapsule({lat,lng,owner,text,photo})`, `addNote(id, {author,text,photo})`, `voteNote(id, noteId, device, delta) -> {votes,counted}`; non-2xx throws `Object.assign(new Error(body.error), { status })`.
- `compose.js`: `openCompose({ title }) -> Promise<{text, photo} | null>`; `compressImage(file) -> Promise<string>` (dataURL JPEG, max side 800, quality 0.7).
- `meter.js`: `renderMeter(count:number, opts?:{lie?:boolean})` into `#meter`.
- `main.js` adds: `refresh()` (every 3000 ms), `seen: Set<id>` for toasts.

- [ ] **Step 1: Implement `api.js`.**
- [ ] **Step 2: Implement `compose.js`** — overlay with title, `<textarea placeholder="say something to the future…">`, `<input type="file" accept="image/*" capture="environment">` with preview, "BURY IT" + "nvm" buttons; empty submit shakes and shows "the future demands SOMETHING".
- [ ] **Step 3: Implement `meter.js`** — semicircle dial (CSS conic-gradient), needle angle `min(count,10)*18deg`, `.shake-1` class always, label `${count} capsules sniffing you`.
- [ ] **Step 4: Wire `#bury`** in `main.js` — `openCompose({title:'🪦 bury a capsule'})` → `createCapsule({...pos, owner: device, ...result})` → `refresh()`.
- [ ] **Step 5: Wire discovery** — after each move/refresh: `inRange = capsules within 40 m` (client-side haversine copy in `main.js`); `renderMeter(inRange.length)`; for unlocked in range not in `seen` → toast "📦 a capsule from the past smells you" + add to `seen`. Locked capsule markers show `🥚 incubating… m:ss or never` updated each second from `msLeft`.
- [ ] **Step 6: Verify** — bury text-only, then photo-only (file picker on laptop): both render; empty is refused; meter changes walking toward/away; within 60 s label flips and toast fires on entering range.
- [ ] **Step 7: Commit** `git add public && git commit -m "feat: bury capsules, range meter, discovery"`

### Task 5: HUSS opening + notes + upvotes + paradox (→ 19:30)

> Board split: **5a** = Steps 1–2 (`sfx.js`, `huss.js`; verify with a temporary
> `?huss` query param that calls `hussOpen()` on load; commit, no `main.js`
> wiring beyond that). **5b** = Steps 3–7.

**Files:**
- Create: `public/js/sfx.js`, `public/js/huss.js`, `public/js/capsuleView.js`, `public/sfx/.gitkeep`
- Modify: `public/js/main.js`

**Interfaces:**
- `sfx.js`: `play(name:'huss'|'kazoo'|'airhorn', { pitch = 1 } = {}) -> void` — `new Audio('/sfx/'+name+'.mp3')` with `playbackRate = pitch`; on error/404 use synth: huss = `speechSynthesis.speak(new SpeechSynthesisUtterance('HUSS'))` (pitch → utterance.pitch, rate 1.4) + 60 Hz sine thud 150 ms; kazoo = sawtooth 300→500 Hz 600 ms with 30 Hz vibrato; airhorn = 3 square waves 466/470/474 Hz 900 ms.
- `huss.js`: `hussOpen() -> Promise<void>`.
- `capsuleView.js`: `showCapsule(capsule, { device, onAdd: () => Promise<capsule>, onVote: (noteId, delta) => Promise<{votes,counted}> }) -> void`.

- [ ] **Step 1: Implement `sfx.js`.**
- [ ] **Step 2: Implement `huss.js`** — full-screen `#overlay` with big wobbling capsule and "TAP TAP TAP"; tap i (1..3): append `<div class="slam">HUSS</div>` at random position/rotation (font-size 20vw, rainbow text-stroke), capsule gets `.shake-i`, `navigator.vibrate?.(80)`, `play('huss', { pitch: 1 + 0.15*(i-1) })`; on tap 3 also `play('airhorn')`, capsule bursts (scale 3, opacity 0, 300 ms), resolve.
- [ ] **Step 3: Implement `capsuleView.js`** — sheet listing notes oldest first (photo `<img>` + text + author short id + "N years ago" where N is random 1–90), 👍 button (delta 1), 👎 button labeled "downvote" (delta 3), vote count; 👑 on the note(s) with max votes > 0; "➕ add yours" → `openCompose({title:'leave something'})` → `onAdd` → re-render; updates counts from vote response.
- [ ] **Step 4: Wire capsule taps in `main.js`** — `scene.onCapsuleTap(c => …)`: out of range → toast "too far. walk. with legs."; locked → toast "🥚 incubating… or never"; `c.owner === device` → paradox: `document.body.classList.add('flip')`, `scene.panic()`, overlay "⚠️ TIME PARADOX ⚠️" 2 s, remove flip, then `showCapsule`; else `await hussOpen()` → `showCapsule`. Record opened capsule (used in Task 7).
- [ ] **Step 5: Wire kazoo** — `play('kazoo')` after successful bury.
- [ ] **Step 6: Verify (two windows; second in a private window = different device)** — A buries; B waits for unlock, walks over, HUSS×3 with sound and shake opens it; B adds a note; A sees it after ≤3 s; B upvotes twice → counts once; downvote adds 3; crown follows max; A tapping own capsule → upside-down TIME PARADOX then notes.
- [ ] **Step 7: Commit** `git add public && git commit -m "feat: HUSS opening, notes, upvotes, paradox"`

### Task 6: Useless gags + 2087 junk (→ 19:40)

> Board split: **6a** = Steps 1–4 (server/junk). **6b** = Steps 5–9 (client
> gags). If 6b starts before Task 4 is merged, stub the meter-lie gag behind
> `if (meter)` and finish it after.

**Files:**
- Create: `lib/junk.js`, `test/junk.test.js`, `public/js/gags.js`
- Modify: `server.js`, `public/js/main.js`, `public/js/meter.js`, `public/js/scene3d.js`

**Interfaces:**
- `lib/junk.js`: `junkFor(capsules, now, rand = Math.random) -> Capsule[]` — greedy clustering: for each capsule not yet clustered, gather all within 40 m; if group size ≥ 3, emit one junk capsule at the group centroid: `id: 'junk-' + firstId`, `owner: 'year-2087'`, `unlockAt: 0`, notes 1–3 from `JUNK_LINES` (deterministic per id using a seeded hash so it doesn't change every poll). `JUNK_LINES` includes: "Photo of a toaster, 2087. *we were so young*", "found this in 2087. it's a rock. still a rock.", "the future is mostly pigeons", "message from 2087: please return my left shoe", "in the future we only communicate via HUSS".
- `server.js`: `GET /api/capsules` returns `[...real, ...junkFor(real, now())].map(publicView)`; notes/vote routes return 404 for ids starting `junk-`.
- `gags.js`: `startGags({ map, scene, meter, setClock })`.

- [ ] **Step 1: Write failing tests `test/junk.test.js`** — 2 capsules 10 m apart → `[]`; 3 capsules within 20 m → length 1, `owner === 'year-2087'`, `unlockAt === 0`, notes length 1–3; 3 capsules 200 m apart → `[]`; calling twice with same input gives same note texts.
- [ ] **Step 2: Run** `npm test` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement `lib/junk.js`** and wire into `server.js`.
- [ ] **Step 4: Run** `npm test` — Expected: all PASS.
- [ ] **Step 5: Client junk votes** — in `main.js`, for `junk-` ids `onVote` just increments locally and `onAdd` toasts "the future is read-only. sorry."
- [ ] **Step 6: Implement gags in `gags.js`:**
  - meter lies: every 25 s `renderMeter(9999, { lie: true })` for 1.5 s, then label "jk" for 1 s.
  - building renames: every 15 s, `map.queryRenderedFeatures({ layers: ['goofy-buildings'] })` → random one → floating `maplibregl.Marker` label at its first coordinate with random name from `["Big Rectangle","The Lesser Nest","Probably Physics","Concrete Opinion","Library?","Building (Derogatory)","Where Dreams Go To Study"]`, removed after 10 s.
  - clock: `#clock` shows `approximately ${randomWeekday}`, re-roll every 10 s; capsule labels already say "or never".
  - trip: every 40 s `scene.trip()` (character rotates 90° forward over 300 ms, lies 1 s, gets up).
  - duck rain: every 60 s `scene.duckRain()` — 40 yellow box ducks (body + head + orange beak) spawn 60 m above player within 80 m, fall with gravity, despawn on ground after 3 s.
  - dancing buildings: every 250 ms `map.setPaintProperty('goofy-buildings','fill-extrusion-height',['*',['coalesce',['get','render_height'],10], 1 + 0.15*Math.sin(t*2)])`.
- [ ] **Step 7:** `scene.trip()` and `scene.duckRain()` already exist in `scene3d.js` (built in Task 3) — just call them; tweak if needed.
- [ ] **Step 8: Verify** (temporarily divide intervals by 10 via `?fast` query param): each gag visibly fires; 3 capsules buried close together → rainbow junk capsule appears and opens with HUSS.
- [ ] **Step 9: Commit** `git add lib test server.js public && git commit -m "feat: useless gags and year-2087 junk capsules"`

### Task 7: Hats + rewind recap (→ 19:50)

**Files:**
- Create: `public/js/recap.js`
- Modify: `public/js/main.js`, `public/js/scene3d.js`

**Interfaces:**
- `main.js` day log in `localStorage['cm.day']` = `{ date: 'YYYY-MM-DD', trail: [{lng,lat,t}], opened: [{id, text, photo, t}] }`; reset when date changes; trail point appended when moved ≥ 5 m. Hat count in `localStorage['cm.hats']`, restored on load via `scene.addHat()` × n.
- `scene.addHat(color)` — stacks a cylinder/cone hat on head at `headTop + 0.5*i`, random colour.
- `recap.js`: `playRecap({ map, trail, opened }) -> Promise<Blob>`.

- [ ] **Step 1: Implement hats** — each successful non-paradox open → `scene.addHat()` + increment `cm.hats`.
- [ ] **Step 2: Implement trail + opened logging** in `main.js`.
- [ ] **Step 3: Implement `recap.js`** — overlay "⏪ REWINDING YOUR DAY ⏪" with VHS scanline CSS; `const stream = map.getCanvas().captureStream(30); const rec = new MediaRecorder(stream, { mimeType: 'video/webm' })`; iterate trail reversed over ~15 s total via `map.easeTo({ center, bearing: bearing+3, duration })`; when passing an opened capsule's time show a card (photo/text) for 1.5 s; stop recorder → resolve Blob. Map must be created with `preserveDrawingBuffer: true` (add to Task 3 options).
- [ ] **Step 4: Wire `#myday`** — trail < 2 points → toast "you have not lived yet today"; else `playRecap` → download link `my-day.webm` auto-clicked.
- [ ] **Step 5: Verify** — open 2 capsules → 2 stacked hats survive reload; walk a loop, press ⏪ My Day → camera rewinds the route, cards pop, a playable `my-day.webm` downloads.
- [ ] **Step 6: Commit** `git add public && git commit -m "feat: hat stack and rewind recap"`

### Task 8: Demo prep (19:50 hard stop)

**Files:**
- Create: `README.md` (replace placeholder), `scripts/seed.js`

- [ ] **Step 1: Write `scripts/seed.js`** — POSTs 4 capsules to `http://localhost:3000/api/capsules`: 3 within 15 m of the Nest (`49.2666, -123.2499`) and 1 at the Rose Garden (`49.2694, -123.2560`), mixed text/photo-less messages, owner `'seed'`.
- [ ] **Step 2: Run** `npm start` then `node scripts/seed.js` — Expected: 4 created; within 60 s a junk capsule appears at the Nest.
- [ ] **Step 3: Write `README.md`** — one-paragraph pitch, features list, `npm i && npm start`, phone access: `cloudflared tunnel --url http://localhost:3000` (gives https so camera/GPS/install work), drop `huss.mp3` in `public/sfx/`, team: (names).
- [ ] **Step 4: Run** `npm test` — Expected: all PASS.
- [ ] **Step 5: Commit and push**

```bash
git add README.md scripts
git commit -m "docs: README and demo seed"
git push
```

- [ ] **Step 6:** Submit `https://github.com/roshanr2706/Vibecode-2026` on the event's submission button.
