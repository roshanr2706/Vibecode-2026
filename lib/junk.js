import { RANGE_M, distanceMeters } from './capsules.js';

export const JUNK_LINES = [
  'Photo of a toaster, 2087. *we were so young*',
  "found this in 2087. it's a rock. still a rock.",
  'the future is mostly pigeons',
  'message from 2087: please return my left shoe',
  'in the future we only communicate via HUSS',
];

// Seeded PRNG so a cluster's junk notes don't change on every poll.
function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// `rand` is accepted per the plan's interface but unused: junk is
// deterministic per cluster id.
export function junkFor(capsules, now, rand = Math.random) {
  const clustered = new Set();
  const out = [];
  for (const c of capsules) {
    if (clustered.has(c.id)) continue;
    const group = capsules.filter(o => !clustered.has(o.id) && distanceMeters(c, o) <= RANGE_M);
    if (group.length < 3) continue;
    group.forEach(o => clustered.add(o.id));

    const id = 'junk-' + c.id;
    const r = seeded(id);
    const lines = [...JUNK_LINES];
    const notes = Array.from({ length: 1 + Math.floor(r() * 3) }, (_, i) => ({
      id: `${id}-${i}`,
      author: 'year-2087',
      text: lines.splice(Math.floor(r() * lines.length), 1)[0],
      photo: null,
      votes: Math.floor(r() * 2087),
      voters: [],
      createdAt: 0,
    }));
    out.push({
      id,
      lat: group.reduce((s, o) => s + o.lat, 0) / group.length,
      lng: group.reduce((s, o) => s + o.lng, 0) / group.length,
      owner: 'year-2087',
      createdAt: 0,
      unlockAt: 0,
      notes,
    });
  }
  return out;
}
