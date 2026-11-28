import { randomUUID } from 'node:crypto';

export const RANGE_M = 40;
export const MIN_DELAY_MS = 20000;
export const MAX_DELAY_MS = 60000;
export const ARCHIVE_MS = 5 * 60 * 1000; // after anyone opens a capsule, it's archived for everyone this long

const R = 6371000;
const rad = d => (d * Math.PI) / 180;

export function distanceMeters(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function makeNote({ author, text, photo }, now) {
  const t = typeof text === 'string' ? text.trim() : '';
  if (!t && !photo) throw new Error('empty');
  return { id: randomUUID(), author, text: t || null, photo: photo || null, votes: 0, voters: [], createdAt: now };
}

export function makeCapsule({ lat, lng, owner, text, photo }, now, rand = Math.random) {
  const note = makeNote({ author: owner, text, photo }, now);
  return {
    id: randomUUID(),
    lat, lng, owner,
    createdAt: now,
    unlockAt: now + MIN_DELAY_MS + Math.round(rand() * (MAX_DELAY_MS - MIN_DELAY_MS)),
    notes: [note],
  };
}

export function isUnlocked(capsule, now) {
  return now >= capsule.unlockAt;
}

export function vote(note, device, delta) {
  if (delta !== 1 && delta !== 3) throw new Error('bad delta');
  if (note.voters.includes(device)) return false;
  note.voters.push(device);
  note.votes += delta;
  return true;
}

export function nearby(capsules, pos, radius = RANGE_M) {
  return capsules.filter(c => distanceMeters(c, pos) <= radius);
}

export function isArchived(capsule, now) {
  return (capsule.archivedUntil ?? 0) > now;
}

export function archive(capsule, now) {
  capsule.archivedUntil = now + ARCHIVE_MS;
}

// photos: false replaces each photo with null (hasPhoto still says one exists),
// so the 3 s list poll stays tiny; GET /api/capsules/:id sends the photos.
// reveal: true shows an archived capsule's notes (only to whoever just opened it).
export function publicView(capsule, now, { photos = true, reveal = false } = {}) {
  const locked = !isUnlocked(capsule, now);
  const archived = isArchived(capsule, now);
  const hidden = locked || (archived && !reveal);
  const { notes, ...rest } = capsule;
  return {
    ...rest,
    locked,
    msLeft: Math.max(0, capsule.unlockAt - now),
    archived,
    archivedMsLeft: Math.max(0, (capsule.archivedUntil ?? 0) - now),
    noteCount: notes.length,
    notes: hidden ? [] : notes.map(({ voters, ...n }) =>
      ({ ...n, hasPhoto: !!n.photo, photo: photos ? n.photo : null })),
  };
}
