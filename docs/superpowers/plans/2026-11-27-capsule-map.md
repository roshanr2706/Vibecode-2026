# Capsule Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A goofy mobile-first PWA where you bury photo/message time capsules on a 3D UBC map, they unlock after a random delay, and passers-by open them with HUSS HUSS HUSS, add notes and upvote.

**Architecture:** Express server holds capsules in a JSON file and serves a static, no-build-step front end. Pure capsule logic lives in `lib/capsules.js` (unit-tested). Front end: MapLibre GL 3D map (OpenFreeMap tiles, extruded buildings) + a three.js custom layer for character, capsules and ducks; ES modules via CDN import map.

**Tech Stack:** Node 20+, Express 4, `node:test`, MapLibre GL JS 4 (CDN), three.js r160+ (CDN), Tailwind CDN.

**Spec:** `docs/superpowers/specs/2026-11-27-capsule-map-design.md`

**Deadline:** coding ends 20:00. Tasks are ordered so every commit is demoable; cut from the end.

## Global Constraints

- Theme is plain time; no Back to the Future references anywhere in copy.
- Character is original blocky "town dude" built from three.js boxes; no Roblox assets.
- Map centre UBC: `[-123.2460, 49.2606]` (lng, lat). Range = 40 m. Unlock delay = random 20–60 s.
- A note needs text or photo (at least one). Photos: client-compressed JPEG, max 800 px side; server body limit 2 MB.
- One vote per device per note; device id = random UUID in `localStorage['cm.device']`.
- Font: Comic Sans MS everywhere. HUSS sound: `public/sfx/huss.mp3` if present, else `speechSynthesis` "HUSS" + WebAudio thud.
- Must work by WASD/joystick with GPS denied (indoor demo).

## Review Focus

- Note with neither text nor photo → server 400, client keeps compose open with a goofy error.
- Opening a capsule that is still locked → server 403, client shows "🥚 incubating… or never".
- Same device votes twice → second vote ignored (count unchanged).
- GPS denied/unavailable → joystick still moves character, no crash.
- Opening your own capsule → TIME PARADOX gag instead of normal open (notes still shown after).

---

### Task 1: Capsule logic + JSON store

**Files:**
- Create: `package.json` (`"type":"module"`, scripts `start: node server.js`, `test: node --test`), `lib/capsules.js`, `lib/store.js`, `test/capsules.test.js`, `.gitignore` (`node_modules`, `data/`)

**Interfaces:**
- Produces (`lib/capsules.js`, all pure, `now` in ms):
  - `distanceMeters(a:{lat,lng}, b:{lat,lng}) -> number` (haversine)
  - `makeNote({author,text,photo}, now) -> Note | throws Error('empty')` — `Note = {id,author,text,photo,votes:0,voters:[],createdAt}`
  - `makeCapsule({lat,lng,owner,text,photo}, now, rand=Math.random) -> Capsule` — `Capsule = {id,lat,lng,owner,createdAt,unlockAt: now+ (20000+rand()*40000), notes:[Note]}`
  - `isUnlocked(capsule, now) -> boolean`
  - `vote(note, device, delta /*1 or 3*/) -> boolean` (false if device already voted)
  - `nearby(capsules, pos, radius=40) -> Capsule[]`
  - `publicView(capsule, now) -> capsule without voters, notes stripped if locked, plus {locked, msLeft}`
- Produces (`lib/store.js`): `load(path) -> Capsule[]`, `save(path, capsules) -> void` (atomic write via temp file + rename; missing file → `[]`)

- [ ] **Step 1: Write failing tests** in `test/capsules.test.js`: distance UBC→100 m north ≈ 100±2; `makeNote({})` throws 'empty'; `makeCapsule` with `rand=()=>0` gives `unlockAt-createdAt===20000`, with `()=>1` → 60000; `isUnlocked` false at createdAt, true at unlockAt; `vote` twice same device → second returns false, votes stays 1; `vote(...,3)` adds 3; `nearby` includes 30 m capsule, excludes 50 m; `publicView` of locked capsule has `notes.length===0`, `locked:true`.
- [ ] **Step 2:** `npm test` → FAIL (module not found).
- [ ] **Step 3:** Implement `lib/capsules.js` and `lib/store.js`. IDs via `crypto.randomUUID()`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: capsule logic and JSON store`.

### Task 2: Express API

**Files:**
- Create: `server.js`, `test/server.test.js`

**Interfaces:**
- Consumes: Task 1.
- Produces: `createApp({dataPath}) -> express app` (exported; `server.js` listens on `PORT||3000` when run directly). Serves `public/` statically.
  - `GET /api/capsules` → `publicView[]`
  - `POST /api/capsules` `{lat,lng,owner,text?,photo?}` → 201 publicView; 400 if empty
  - `POST /api/capsules/:id/notes` `{author,text?,photo?}` → 201 publicView; 403 `{error:'locked'}` if locked; 400 empty; 404 unknown
  - `POST /api/capsules/:id/notes/:noteId/vote` `{device,delta}` → 200 `{votes, counted}`; delta must be 1 or 3 else 400

- [ ] **Step 1: Write failing tests** (start app on port 0 with a temp dataPath, use `fetch`): create capsule → 201 and `locked:true`; add note to locked capsule → 403; empty capsule → 400; after forcing `unlockAt` in the data file to past, add note → 201 and notes length 2; vote twice same device → `counted:false`, votes 1; delta 7 → 400.
- [ ] **Step 2:** `npm i express` then `npm test` → FAIL.
- [ ] **Step 3:** Implement `server.js` (`express.json({limit:'2mb'})`, load/save on every write).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: capsule API`.

### Task 3: PWA shell + 3D UBC map + character + movement

**Files:**
- Create: `public/index.html`, `public/manifest.webmanifest`, `public/sw.js`, `public/icon.svg`, `public/css/goofy.css`, `public/js/main.js`, `public/js/map.js`, `public/js/scene3d.js`, `public/js/controls.js`

**Interfaces:**
- Produces:
  - `map.js`: `createMap(container) -> Promise<maplibregl.Map>` — style `https://tiles.openfreemap.org/styles/liberty`, centre per constraints, zoom 17.5, pitch 60; adds `fill-extrusion` layer `goofy-buildings` from source `openmaptiles` layer `building`, height `render_height`, pastel colour by `match` on id mod 5.
  - `scene3d.js`: `createScene(map) -> {setPlayer(lngLat, headingRad), setCapsules(capsules), addHat(), tick(t)}` as a MapLibre custom layer (`type:'custom', renderingMode:'3d'`) using `MercatorCoordinate`. Character = boxes (head, body, arms, legs) with waddle.
  - `controls.js`: `createControls({onMove(lngLat, heading)})` — WASD + on-screen joystick (pointer events) move ~1.4 m/frame-second; `navigator.geolocation.watchPosition` overrides when available, silently ignored on error.
  - `main.js` holds state `{pos, capsules, device}`; camera `map.easeTo({center:pos})` follows player.
- `sw.js`: cache-first for `/`, `/css/*`, `/js/*`; network for `/api/*`.

- [ ] **Step 1:** Build files. `npm start`, open `http://localhost:3000`.
- [ ] **Step 2: Verify in browser:** tilted 3D UBC with pastel buildings; blocky character visible at centre; WASD and joystick move it and camera follows; console has no errors; manifest detected (DevTools Application tab).
- [ ] **Step 3:** If custom layer fails, use fallback from spec (three.js transparent overlay canvas at screen centre) and note it in the commit.
- [ ] **Step 4:** Commit `feat: PWA shell, 3D UBC map, character`.

### Task 4: Bury capsules + range meter + discovery popup

**Files:**
- Create: `public/js/api.js`, `public/js/compose.js`, `public/js/meter.js`
- Modify: `public/js/main.js`, `public/js/scene3d.js`

**Interfaces:**
- `api.js`: `listCapsules()`, `createCapsule(body)`, `addNote(id, body)`, `voteNote(id, noteId, device, delta)` — return parsed JSON, throw `{status}` on non-2xx.
- `compose.js`: `openCompose({title}) -> Promise<{text, photo} | null>` — textarea + `<input type=file accept=image/* capture=environment>`, compresses to JPEG ≤800 px via canvas; resolves null on cancel; rejects empty locally with goofy message.
- `meter.js`: `renderMeter(count)` — shaky dial bottom-left.
- `main.js`: poll `listCapsules()` every 3 s; "BURY" button → compose → `createCapsule({lat,lng,owner:device,...})`; each move recompute `nearby`; first time an unlocked capsule enters range → toast "📦 a capsule from the past smells you"; locked ones show "🥚 incubating… 0:42 or never" label in 3D/HTML marker.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify:** bury a capsule with text only, then photo only — both appear as wobbly 3D capsules; empty submit is refused; meter count changes as you walk toward/away; after ≤60 s the label flips and walking into range triggers the toast.
- [ ] **Step 3:** Commit `feat: bury capsules, range meter, discovery`.

### Task 5: HUSS HUSS HUSS opening + notes + upvotes + paradox

**Files:**
- Create: `public/js/huss.js`, `public/js/sfx.js`, `public/js/capsuleView.js`, `public/sfx/.gitkeep`

**Interfaces:**
- `sfx.js`: `play(name /*'huss'|'kazoo'|'airhorn'*/, {pitch=1})` — tries `/sfx/<name>.mp3`, falls back to WebAudio synth (huss: speechSynthesis "HUSS" + low thud; kazoo: buzzy saw sweep; airhorn: stacked square waves).
- `huss.js`: `hussOpen(capsuleEl) -> Promise<void>` — full-screen overlay, 3 taps; each tap: giant rotated "HUSS" text slam, shake class with increasing intensity, `navigator.vibrate?.(80)`, `play('huss',{pitch:1+0.15*i})`; 3rd tap also `play('airhorn')` and resolves.
- `capsuleView.js`: `showCapsule(capsule, {device, onAdd, onVote})` — notes oldest first, photo + text, 👍 (delta 1) and 👎 "downvote" (delta 3), crown 👑 on max votes; "Add yours" → `openCompose` → `addNote`.
- `main.js`: tap a capsule in range → if locked show incubating; if `owner===device` → TIME PARADOX (body `transform: rotate(180deg)` 2 s, character panic spin, text "⚠️ TIME PARADOX") then view; else `hussOpen` → `showCapsule`. Bury plays kazoo.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** with two browser windows (second in private mode = different device): window A buries; window B waits for unlock, walks over, HUSS×3 opens it, adds a note; A sees B's note after poll; upvote twice counts once; downvote adds 3; crown moves; A opening own capsule shows paradox.
- [ ] **Step 3:** Commit `feat: HUSS opening, notes, upvotes, paradox`.

### Task 6: Useless gags

**Files:**
- Create: `public/js/gags.js`, `lib/junk.js`, `test/junk.test.js`
- Modify: `server.js` (`GET /api/capsules` appends junk), `public/js/scene3d.js`, `public/js/meter.js`, `public/js/main.js`

**Interfaces:**
- `lib/junk.js`: `junkFor(capsules, now, rand) -> Capsule[]` — for each cluster of ≥3 real capsules within 40 m, one unlocked junk capsule at the cluster centroid with `owner:'year-2087'`, 1–3 template notes ("Photo of a toaster, 2087. *we were so young*"). Junk id prefix `junk-`; note/vote endpoints return 404 for junk (client votes locally only).
- `gags.js`: `startGags({map, scene, meter})` — meter lies (every ~25 s shows 9999 for 1.5 s then "jk"); random building renamed via floating label ("Big Rectangle", "The Lesser Nest", "Probably Physics", "Concrete Opinion", "Library?"); clock top-right "approximately Thursday" (random weekday, flips every 10 s); character trips and falls over every ~40 s; rubber-duck rain burst (three.js yellow box ducks) every ~60 s; buildings dance (`setPaintProperty('goofy-buildings','fill-extrusion-height', ['*',['get','render_height'], 1+0.15*sin(t)])` throttled to 4 Hz).

- [ ] **Step 1: Write failing tests** `test/junk.test.js`: 2 nearby capsules → `[]`; 3 within 40 m → 1 junk unlocked with `owner==='year-2087'`; 3 spread 200 m apart → `[]`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement `lib/junk.js`, wire into GET. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Implement `gags.js`; verify each gag fires in browser (temporarily shorten intervals).
- [ ] **Step 6:** Commit `feat: useless gags and year-2087 junk capsules`.

### Task 7: Hats + end-of-day recap video

**Files:**
- Create: `public/js/recap.js`
- Modify: `public/js/scene3d.js`, `public/js/main.js`

**Interfaces:**
- `main.js` records `trail: [{lng,lat,t}]` (every 5 m) and `opened: [{capsuleId, photo, text, t}]` in `localStorage['cm.day']`; each opened capsule → `scene.addHat()` (stacked, random colour, persisted count `cm.hats`).
- `recap.js`: `playRecap({map, scene, trail, opened}) -> Promise<Blob>` — "⏪ REWINDING YOUR DAY" overlay, camera flies the trail in reverse over ~15 s, pops opened photos/text as cards when passed; records `map.getCanvas().captureStream(30)` with `MediaRecorder` (webm) and offers download "my-day.webm".

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify:** open 2 capsules → 2 hats stacked; "My Day" button plays rewind and downloads a playable webm.
- [ ] **Step 3:** Commit `feat: hats and rewind recap`.

### Task 8: Demo prep (19:50 hard stop)

- [ ] Seed 4 capsules around the Nest via API (3 clustered → junk appears); set no real secrets.
- [ ] README: what it is, `npm i && npm start`, phone access via quick tunnel (`cloudflared tunnel --url http://localhost:3000`), team names placeholder.
- [ ] `npm test` → PASS; commit `docs: README and demo seed`; `git push`; submit repo link.
