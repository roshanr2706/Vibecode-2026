// Task 13: debug panel. One "🛠 debug" button opens a sheet of cheats for
// testing and demos: speed, weather, spawn capsules, trigger events, Uncle Dale.
const WEATHER = [['sun', '☀️'], ['clouds', '☁️'], ['rain', '🌧️'], ['storm', '⛈️'], ['snow', '❄️'], ['fog', '🌫️']];

export function startDebug({ controls, weather, dale, dalePos, getPos, events, spawnCapsule, toast }) {
  const open = document.createElement('button');
  open.className = 'hud fixed top-28 left-3 goofy-btn text-xs';
  open.textContent = '🛠 debug';
  document.body.append(open);

  const panel = document.createElement('div');
  panel.className = 'hud fixed top-40 left-3 hidden w-[min(18rem,calc(100%-1.5rem))] max-h-[60dvh] overflow-y-auto rounded-2xl border-4 border-black bg-yellow-200 p-3 shadow-[6px_6px_0_#ff4fd8] text-sm grid gap-3';
  panel.style.zIndex = 20;
  document.body.append(panel);
  open.addEventListener('click', () => panel.classList.toggle('hidden'));

  const section = (title) => {
    const s = document.createElement('div');
    s.innerHTML = `<div class="font-black mb-1"></div><div class="flex flex-wrap gap-1"></div>`;
    s.firstElementChild.textContent = title;
    panel.append(s);
    return s.lastElementChild;
  };
  const button = (row, label, fn) => {
    const b = document.createElement('button');
    b.className = 'goofy-btn text-xs px-2';
    b.textContent = label;
    b.addEventListener('click', async () => {
      b.disabled = true;
      try { await fn(b); } catch (e) { toast(`debug failed: ${e.message}`); } finally { b.disabled = false; }
    });
    row.append(b);
    return b;
  };

  // movement
  const move = section('🏃 movement');
  const paintSpeed = (b) => (b.textContent = `🐇 15x speed: ${controls.speed > 1 ? 'on' : 'off'}`);
  paintSpeed(button(move, '', (b) => { controls.setSpeed(controls.speed > 1 ? 1 : 15); paintSpeed(b); }));
  button(move, '🧔 go to Uncle Dale', () => controls.teleport({ lat: dalePos.lat - 20 / 111320, lng: dalePos.lng }, 0));

  // weather
  const sky = section('🌦️ weather');
  for (const [kind, icon] of WEATHER) button(sky, `${icon} ${kind}`, () => weather.set(kind));

  // capsules: unlocked right away, scattered 5-30 m around you
  const caps = section('📦 capsules (unlocked, near you)');
  const scatter = (n) => Promise.all(Array.from({ length: n }, () => {
    const p = getPos(), a = Math.random() * Math.PI * 2, d = 5 + Math.random() * 25;
    return spawnCapsule({
      lat: p.lat + (Math.cos(a) * d) / 111320,
      lng: p.lng + (Math.sin(a) * d) / (111320 * Math.cos((p.lat * Math.PI) / 180)),
    });
  }));
  button(caps, '+1 capsule', async () => { await scatter(1); toast('📦 a capsule fell out of nowhere'); });
  button(caps, '+3 (makes 2087 junk)', async () => { await scatter(3); toast('📦📦📦 capsule rain'); });

  // random events
  const ev = section('🎲 events');
  for (const [label, fn] of Object.entries(events)) button(ev, label, fn);
  button(ev, '🎲 surprise me', () => Object.values(events)[Math.floor(Math.random() * Object.keys(events).length)]());

  // Uncle Dale
  const npc = section('🧔 Uncle Dale');
  const paintStock = (b) => (b.textContent = `🚐 restock (has ${dale.stock})`);
  const restockBtn = button(npc, '', async (b) => {
    dale.restock();
    // make sure there is something on campus for him to hand out
    await spawnCapsule({ lat: dalePos.lat + 0.0004, lng: dalePos.lng });
    paintStock(b);
    toast('🚐 Uncle Dale restocked his van');
  });
  paintStock(restockBtn);
  setInterval(() => { if (!panel.classList.contains('hidden')) paintStock(restockBtn); }, 1000);
}
