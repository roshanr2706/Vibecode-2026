# Capsule Map — design (WiCS Vibe-Code-a-Thon 2026, Useless Stream)

Theme: "Hack to the Future", read as plain **time**. No movie references.

## Intent
A goofy, deliberately-bad-UI map app. You bury photo "time capsules" at real
spots; they stay locked for a random delay; then whoever wanders past next gets
a popup, opens it, and leaves their own photo on the pin. End of day, your walk
plays back as a recap video ("going back in time"). Pokémon-Go-style, starring
an original blocky "town dude" persona. Useless on purpose.

## Goals (in build order)
1. Real 3D map of UBC, your blocky character on it, moved by joystick / WASD
   (so the indoor demo works). Real GPS = optional toggle, stretch.
2. Bury a capsule at your spot: a photo, a message, or both (at least one).
   Each later visitor's addition is also photo and/or message.
3. Random unlock delay per capsule (demo: ~20–60 s; shows "🥚 incubating… 0:42").
4. Range meter: shaky dial showing how many capsules are within range.
5. Walk near an unlocked capsule → goofy popup → open it by tapping 3 times,
   each tap slamming a giant "HUSS" onto the screen (HUSS… HUSS… HUSS!) with
   the capsule shaking harder each time, bursting open on the 3rd, each tap
   playing the "HUSS" sound effect (team-supplied `public/sfx/huss.mp3`; until
   it exists, fallback = browser speech saying "HUSS" + a synthesized thud),
   pitched up a bit each tap → see everything
   left there (photos + messages, oldest first) → add yours (pin updates for
   the next person). Each note has an upvote button (one vote per device,
   stored server-side); the top-voted note gets a goofy crown.
6. Busy spots: randomly generated junk capsules ("Photo of a toaster, 2087").
7. Goofy UI: Comic Sans, dodging buttons, absurd loading bars, sound effects.
   Opening your own capsule → "⚠️ TIME PARADOX" (screen flips, character panics).
8. Hats: each opened capsule gives a hat, stacked on your character forever.
9. Daily recap: character retraces today's route (rewinding), capsule photos
   pop up; recorded in-browser to a downloadable video (MediaRecorder).

10. Extra useless vibes (team-picked):
    - Range meter lies: sometimes shows 9,999 capsules nearby, then "jk".
    - Buildings get renamed at random: "Big Rectangle", "The Lesser Nest",
      "Probably Physics"…
    - Silly time readouts: "unlocks in 0:42 or never"; clock says
      "approximately Thursday".
    - Bad sounds: kazoo on bury, airhorn on the last HUSS.
    - Downvote button actually adds 3 votes.
    - Character walks badly: waddles, sometimes falls over.
    - Meaningless weather: rubber ducks randomly rain over campus in 3D.
    - Buildings dance: extruded buildings bob up and down to a beat.

## Non-goals
Accounts/login, real security, a fully 3D world/terrain, AI APIs,
app-store native app, Roblox assets (our character is original).

## Approaches
1. **Chosen:** Leaflet + OpenStreetMap, simulated movement, tiny Node/Express
   server storing capsules in a JSON file so multiple browsers share pins.
   Demo-safe indoors.
2. Real-GPS-only phone web app: most authentic, but needs HTTPS hosting and
   can't move indoors at judging. Too risky in 2 h.
3. Fake cartoon town, no real map: easiest, but loses "real spot" discovery.

## Decided by the team
- **Mobile-first PWA**: installable (manifest + service worker), full-screen,
  portrait, thumb-sized controls, real camera via `<input capture>` /
  getUserMedia, real GPS on by default with an on-screen joystick fallback
  (for the indoor demo).
- **three.js for 3D**: the blocky character (and its hat stack) and the wobbly
  capsule pins are three.js models placed in the 3D map; the end-of-day recap
  flies the camera back along the route.
- **UBC fully 3D for the demo**: tilted 3D map with extruded buildings,
  camera following the character Pokémon-Go style.

## Calls made by Claude
- Stack: plain HTML/JS (ES modules, no build step) + Tailwind CDN + three.js
  (CDN import map) + MapLibre GL JS with free OpenFreeMap vector tiles (no API
  key) for the 3D map: buildings via `fill-extrusion` from OSM heights, recolored
  in goofy pastel; three.js rendered inside the map as a MapLibre custom layer.
  Express back end, JSON file DB.
- Fallback if the custom layer fights us: MapLibre 3D map + three.js on a
  transparent canvas overlay at screen center.
- HTTPS for phones (camera, GPS, service worker all require it): run Express on
  the laptop and expose it with a free quick tunnel (e.g. Cloudflare quick
  tunnel); localhost works for laptop dev.
- Photos stored as compressed data URLs in the JSON (fine for a demo).
- "Range" ≈ 40 m; junk capsules spawn where ≥3 real capsules cluster.
- Two browser windows = "two people" for the demo.
