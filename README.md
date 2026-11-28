# Capsule Map 🪦📦

**WiCS Vibe-Code-a-Thon 2026 · Useless Stream · theme: Hack to the Future**

**Live demo: https://vibes.artemiswest.duckdns.org** (open it on your phone, then *Add to Home Screen*)

Bury goofy time capsules (a photo, a message, or both) anywhere on a 3D map of
UBC. Each one stays locked for a random amount of time. Once it ripens, whoever
wanders past next gets a popup, cracks it open with **HUSS HUSS HUSS** (or **ALMOST ALMOST
ALMOST**, or **I GOT THIS**), reads what everyone left, upvotes the best note and
leaves their own. At the end of the day, **⏪ My Day** rewinds your whole walk as
a VHS-style video.

It solves no problems. It's useless on purpose. 💜

## What it does

- **3D UBC**: tilted MapLibre map with pastel, roofed, labelled campus buildings
  that occasionally dance and get renamed ("Big Rectangle", "Probably Physics").
- **Blocky town dude**: an original three.js character that waddles, trips,
  panics and wears a growing stack of hats.
- **Move with real GPS, or with WASD / the on-screen joystick** (for indoor demos).
- **Bury a capsule**: photo and/or message, unlocks after a random 20–60 s
  ("🥚 incubating… 0:42 or never").
- **Range meter**: how many capsules are "sniffing you" within 40 m. It lies
  sometimes ("9,999" … "jk").
- **HUSS HUSS HUSS**: tap 3 times to open. Each tap slams a giant word at a random
  angle and plays one take of the chant. HUSS, ALMOST or I GOT THIS is picked at
  random.
- **Notes + upvotes**: one vote per phone; 👑 crown on the top note; the
  "downvote" button adds 3 votes.
- **TIME PARADOX**: open your own capsule and the screen flips upside down.
- **Year-2087 junk**: busy spots (3+ capsules) spawn capsules from the future
  ("the future is mostly pigeons").
- **Uncle Dale**: a relaxed beach dad north of Main Mall. Walk up for a wise
  quote ("Kid, the tide doesn't hurry…") and a random capsule from his van.
- **Real UBC weather**: live from Open-Meteo (no key; only UBC's coordinates are
  sent), shown in 3D: rain, storm, snow, fog, clouds, sun. Tap the chip to cycle.
- **E-scooter hit-and-runs**: every so often a rider flattens your dude.
- **Useless extras**: rubber-duck rain, "approximately Thursday" clock, kazoo and
  airhorn, buildings that yell clips at you when you walk up.
- **⏪ My Day**: camera rewinds your route, the dude walks it backwards, the
  clock runs back in time, capsule cards pop up; downloads `my-day.webm`.
- **Installable PWA**: add to home screen, full screen, portrait.

## Run it

Needs Node 20+.

```bash
npm install
npm start                       # http://localhost:3000
node scripts/seed.js --reset    # optional: fill the map with demo capsules
npm test                        # node:test suites
```

### On a phone

Camera, GPS and "install app" need **https**. Share the laptop's server through a
free quick tunnel:

```bash
cloudflared tunnel --url http://localhost:3000
```

Open the `https://….trycloudflare.com` link it prints on your phone, then use
*Add to Home Screen*.

### Demo tips

- Two browser windows (one private) = two different people.
- `?huss`, `?huss=huss`, `?huss=almost` open the HUSS screen straight away.
- `?fast` makes every gag fire 10× more often; `?weather=snow` forces weather.
- **🛠 debug** button: change speed and weather, spawn unlocked capsules nearby,
  trigger events, restock Uncle Dale.

## How it's built

| Part | Tech |
|---|---|
| Server | Node + Express, capsules stored in `data/capsules.json` |
| Capsule rules | `lib/capsules.js` (unlock delay, range, votes), `lib/junk.js` |
| Map | MapLibre GL JS 4 + free OpenFreeMap tiles (no API key) |
| 3D | three.js inside the map as a MapLibre custom layer |
| Front end | plain ES modules, Tailwind CDN, no build step |
| Recap video | canvas compositing + `MediaRecorder` |

Design and the build plan live in `docs/superpowers/`. The team split work
with the claim → branch → merge → done workflow and task board in
`docs/superpowers/plans/2026-11-27-capsule-map.md`.

## Team

**BackToCBTF**

Built in 2 hours on Nov 27, 2026, with a lot of help from AI coding agents.
