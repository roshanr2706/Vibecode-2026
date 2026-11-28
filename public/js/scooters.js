// Task 9: lime scooters. Parked around campus; walk up, hop on, go 10x faster,
// wear a helmet. Hop off and the scooter stays where you left it (this device only).
const RIDE_SPEED = 10;
const REACH_M = 20;
const COUNT = 14;

// Fixed spots (seeded) so everyone's campus looks the same.
function spots(center) {
  let h = 20260;
  const r = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
  const list = [{ id: 's0', dn: 14, de: 10, rot: 0.6 }]; // one right next to spawn
  for (let i = 1; i < COUNT; i++) {
    const ang = r() * Math.PI * 2, dist = 40 + r() * 260;
    list.push({ id: `s${i}`, dn: Math.cos(ang) * dist, de: Math.sin(ang) * dist, rot: r() * Math.PI * 2 });
  }
  const mPerLng = 111320 * Math.cos((center.lat * Math.PI) / 180);
  return list.map(({ id, dn, de, rot }) => ({ id, rot, lat: center.lat + dn / 111320, lng: center.lng + de / mPerLng }));
}

const metres = (a, b) => Math.hypot(
  (b.lat - a.lat) * 111320,
  (b.lng - a.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180));

export function startScooters({ scene, controls, center, getPos, getHeading, toast }) {
  const scooters = spots(center);
  let riding = null; // the scooter object while riding

  const btn = document.createElement('button');
  btn.className = 'hud fixed inset-x-0 mx-auto w-fit bottom-24 goofy-btn text-lg hidden'; // no translate: .goofy-btn:active overrides transform
  document.body.append(btn);

  const nearest = () => {
    const pos = getPos();
    let best = null, bestD = REACH_M;
    for (const s of scooters) { const d = metres(pos, s); if (d < bestD) { best = s; bestD = d; } }
    return best;
  };

  function paint() {
    scene.setScooters(scooters.filter((s) => s !== riding));
    if (riding) { btn.textContent = '🦶 hop off'; btn.classList.remove('hidden'); return; }
    const near = nearest();
    btn.classList.toggle('hidden', !near);
    btn.textContent = '🛴 hop on';
  }

  function toggle() {
    if (riding) {
      const pos = getPos();
      Object.assign(riding, { lat: pos.lat, lng: pos.lng, rot: Math.PI - getHeading() });
      riding = null;
      controls.setSpeed(1);
      scene.setRiding(false);
      toast('parked. responsibly. probably.');
    } else {
      const near = nearest();
      if (!near) return toast('no scooter here. just vibes.');
      riding = near;
      controls.setSpeed(RIDE_SPEED);
      scene.setRiding(true);
      toast('🛴 helmet on. safety first, speed second.');
    }
    paint();
  }

  btn.addEventListener('click', toggle);
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'e' || e.target.closest?.('input, textarea')) return;
    toggle();
  });

  paint();
  return { onMove: paint, toggle, get riding() { return !!riding; } };
}
