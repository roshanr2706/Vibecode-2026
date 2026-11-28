// Task 11: Uncle Dale, a relaxed beach dad who lives north of Main Mall.
// Walk up to him, talk, get a wise quote and a random capsule from somewhere.
export const DALE = { lat: 49.267775, lng: -123.247888 };
const TALK_M = 40;
const STOCK = 3; // capsules in his van before he needs a restock

const QUOTES = [
  "Kid, the tide doesn't hurry, and it still gets everywhere.",
  "Every rock was a mountain once. Be patient with yourself.",
  "Sunscreen is just love you can rub on.",
  "You can't rewind a sunset, but you can show up for the next one.",
  "The best van is the one you're sleeping in.",
  "When life gives you sand, build something. Then let it wash away. That's the point.",
  "I never learned to read sheet music. I just played until it sounded like me.",
  "A message in a bottle is just a text that took its time.",
  "Your future self is gonna be so proud of you. Or confused. Probably both.",
  "Flip-flops teach you to walk slow. Walking slow teaches you everything else.",
  "Don't worry about being cool. Worry about being kind. Cool comes free with that.",
  "Some days you're the scooter, some days you're the guy on the ground. Both are okay.",
];

const metres = (a, b) => Math.hypot(
  (b.lat - a.lat) * 111320,
  (b.lng - a.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180));
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function startNpc({ map, scene, getPos, getGift, onGift, toast }) {
  scene.addNpc(DALE);

  const name = document.createElement('div');
  name.className = 'cap-label';
  name.textContent = '🧔 Uncle Dale';
  new maplibregl.Marker({ element: name, anchor: 'top', offset: [0, 6] }).setLngLat([DALE.lng, DALE.lat]).addTo(map);

  const btn = document.createElement('button');
  // no translate centring: .goofy-btn:active overrides transform
  btn.className = 'hud fixed inset-x-0 mx-auto w-fit bottom-24 goofy-btn text-lg hidden';
  btn.textContent = '💬 talk to Uncle Dale';
  document.body.append(btn);

  let bubble = null, talking = false, stock = STOCK;
  const say = (text, ms = 6000) => {
    bubble?.remove();
    const el = document.createElement('div');
    el.className = 'cap-label';
    el.style.cssText = 'white-space: normal; max-width: 220px; font-size: 13px; text-align: center;';
    el.textContent = `“${text}”`;
    bubble = new maplibregl.Marker({ element: el, offset: [0, -150] }).setLngLat([DALE.lng, DALE.lat]).addTo(map);
    const mine = bubble;
    setTimeout(() => { if (bubble === mine) { mine.remove(); bubble = null; } }, ms);
  };

  async function talk() {
    if (talking) return;
    if (metres(getPos(), DALE) > TALK_M) return toast("he can't hear you. he's very relaxed. walk closer.");
    talking = true;
    try {
      say(pick(QUOTES));
      await new Promise((r) => setTimeout(r, 2500));
      if (stock <= 0) { say("Van's empty, kid. I gave away everything I had. Come back after I restock.", 4000); return; }
      const gift = getGift();
      if (!gift) { say("I'd give you a capsule, but the universe is empty right now. Bury one, kid.", 4000); return; }
      toast('🎁 Uncle Dale found a capsule in his van. it smells like sand.');
      stock--;
      await onGift(gift);
    } finally {
      talking = false;
    }
  }

  btn.addEventListener('click', talk);
  map.on('click', (e) => {
    const p = map.project([DALE.lng, DALE.lat]);
    if (Math.hypot(p.x - e.point.x, p.y - e.point.y - 40) < 60) talk();
  });

  const onMove = () => btn.classList.toggle('hidden', metres(getPos(), DALE) > TALK_M);
  onMove();
  function restock() { stock = STOCK; say('Fresh capsules in the van. Smells like sand and possibility.', 4000); }
  return { onMove, talk, restock, get stock() { return stock; } };
}
