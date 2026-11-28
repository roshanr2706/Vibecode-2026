// Useless gags. Add ?fast to the URL to make every gag fire 10x more often.
import { BUILDING_LABELS, setBuildingNickname, setBuildingStretch } from './map.js';
const FAST = new URLSearchParams(location.search).has('fast');
const every = (ms, fn) => setInterval(fn, FAST ? ms / 10 : ms);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const NAMES = ['Big Rectangle', 'The Lesser Nest', 'Probably Physics', 'Concrete Opinion',
  'Library?', 'Building (Derogatory)', 'Where Dreams Go To Study'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function startGags({ map, scene, meter: showMeterJoke, setClock, onScooterHit }) {
  // clock: approximately <some weekday>
  const rollClock = () => setClock(`approximately ${pick(DAYS)}`);
  rollClock();
  every(10000, rollClock);

  if (showMeterJoke) every(25000, showMeterJoke);

  // building renames
  every(15000, () => {
    const { clientWidth: width, clientHeight: height } = map.getCanvas();
    // Keep the gag away from the HUD and clipped labels at the screen edges.
    const area = [[width * 0.1, height * 0.18], [width * 0.9, height * 0.75]];
    const building = pick(map.queryRenderedFeatures(area, { layers: [BUILDING_LABELS] }));
    if (!building) return;
    const { buildingId } = building.properties;
    setBuildingNickname(map, buildingId, pick(NAMES));
    setTimeout(() => setBuildingNickname(map, buildingId), FAST ? 1000 : 10000);
  });

  // the dude trips over nothing
  every(40000, () => scene.trip());

  // it rains ducks
  every(60000, () => scene.duckRain());

  // Task 10: an e-scooter rider flattens you at random (every 45-120 s)
  const nextHit = () => setTimeout(() => {
    scene.scooterHit(onScooterHit);
    nextHit();
  }, (45000 + Math.random() * 75000) / (FAST ? 10 : 1));
  nextHit();

  // buildings dance
  setInterval(() => {
    const t = performance.now() / 1000;
    setBuildingStretch(map, 1 + 0.15 * Math.sin(t * 2));
  }, 250);
}
