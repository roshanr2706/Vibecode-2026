import express from 'express';
import { pathToFileURL } from 'node:url';
import { makeCapsule, makeNote, isUnlocked, isArchived, archive, vote, publicView } from './lib/capsules.js';
import { load, save } from './lib/store.js';
import { junkFor } from './lib/junk.js';

const CLIENT_ERRORS = new Set(['empty', 'bad delta']);

export function createApp({ dataPath, now = Date.now }) {
  const app = express();
  // junk capsules are generated on the fly, so their archive times live in memory
  const junkArchive = new Map(); // id -> archivedUntil
  const withJunk = (real, t) => [...real, ...junkFor(real, t).map(j => ({ ...j, archivedUntil: junkArchive.get(j.id) ?? 0 }))];
  app.use(express.json({ limit: '2mb' }));

  // load -> mutate -> save; fn returns [status, body]
  const write = fn => (req, res) => {
    try {
      const caps = load(dataPath);
      const [status, body, dirty = true] = fn(req, caps);
      if (dirty && status < 400) save(dataPath, caps);
      res.status(status).json(body);
    } catch (e) {
      if (CLIENT_ERRORS.has(e.message)) return res.status(400).json({ error: e.message });
      console.error(e);
      res.status(500).json({ error: 'server' });
    }
  };

  app.get('/api/capsules', (req, res) => {
    const t = now();
    const real = load(dataPath);
    res.json(withJunk(real, t).map(c => publicView(c, t, { photos: false })));
  });

  // one capsule with its photos (fetched when a capsule is opened)
  app.get('/api/capsules/:id', (req, res) => {
    const t = now();
    const real = load(dataPath);
    const cap = withJunk(real, t).find(c => c.id === req.params.id);
    if (!cap) return res.status(404).json({ error: 'not found' });
    res.json(publicView(cap, t));
  });

  app.post('/api/capsules', write((req, caps) => {
    const { lat, lng, owner, text, photo } = req.body ?? {};
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [400, { error: 'bad position' }, false];
    const t = now();
    const cap = makeCapsule({ lat, lng, owner, text, photo }, t);
    caps.push(cap);
    return [201, publicView(cap, t)];
  }));

  // Open a capsule: archives it for everyone for ARCHIVE_MS and returns its notes to the opener.
  app.post('/api/capsules/:id/open', write((req, caps) => {
    const t = now();
    const id = req.params.id;
    let cap = caps.find(c => c.id === id);
    if (!cap && id.startsWith('junk-')) {
      cap = withJunk(caps, t).find(c => c.id === id);
      if (!cap) return [404, { error: 'not found' }, false];
      if (isArchived(cap, t)) return [423, { error: 'archived', msLeft: cap.archivedUntil - t }, false];
      archive(cap, t);
      junkArchive.set(id, cap.archivedUntil);
      return [200, publicView(cap, t, { reveal: true }), false];
    }
    if (!cap) return [404, { error: 'not found' }, false];
    if (!isUnlocked(cap, t)) return [403, { error: 'locked' }, false];
    if (isArchived(cap, t)) return [423, { error: 'archived', msLeft: cap.archivedUntil - t }, false];
    archive(cap, t);
    return [200, publicView(cap, t, { reveal: true })];
  }));

  // year-2087 junk is read-only
  app.post('/api/capsules/:id/notes*', (req, res, next) =>
    req.params.id.startsWith('junk-') ? res.status(404).json({ error: 'not found' }) : next());

  app.post('/api/capsules/:id/notes', write((req, caps) => {
    const cap = caps.find(c => c.id === req.params.id);
    if (!cap) return [404, { error: 'not found' }, false];
    const t = now();
    if (!isUnlocked(cap, t)) return [403, { error: 'locked' }, false];
    const { author, text, photo } = req.body ?? {};
    cap.notes.push(makeNote({ author, text, photo }, t));
    return [201, publicView(cap, t, { reveal: true })]; // the writer is the one reading it
  }));

  app.post('/api/capsules/:id/notes/:noteId/vote', write((req, caps) => {
    const cap = caps.find(c => c.id === req.params.id);
    const note = cap?.notes.find(n => n.id === req.params.noteId);
    if (!note) return [404, { error: 'not found' }, false];
    const { device, delta } = req.body ?? {};
    const counted = vote(note, device, delta);
    return [200, { votes: note.votes, counted }, counted];
  }));

  // Debug panel: bury an already-unlocked capsule (skips the 20-60 s wait)
  const DEBUG_LINES = ['a debug capsule. it contains debug.', 'hello from a test ghost 👻',
    'this capsule was summoned, not buried', 'lorem ipsum but make it the future'];
  app.post('/api/debug/capsule', write((req, caps) => {
    const { lat, lng, text } = req.body ?? {};
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [400, { error: 'bad position' }, false];
    const t = now();
    const line = text || DEBUG_LINES[Math.floor(Math.random() * DEBUG_LINES.length)];
    const cap = makeCapsule({ lat, lng, owner: 'debug-ghost', text: line }, t);
    cap.unlockAt = t;
    caps.push(cap);
    return [201, publicView(cap, t)];
  }));

  // Presence: each client posts its position every few seconds and gets back everyone else seen recently.
  const PRESENCE_TTL = 15000;
  const presence = new Map(); // device -> { lat, lng, heading, t }
  app.post('/api/presence', (req, res) => {
    const { device, lat, lng, heading } = req.body ?? {};
    if (typeof device !== 'string' || !Number.isFinite(lat) || !Number.isFinite(lng))
      return res.status(400).json({ error: 'bad presence' });
    const t = now();
    presence.set(device.slice(0, 64), { lat, lng, heading: Number(heading) || 0, t });
    const others = [];
    for (const [id, p] of presence) {
      if (t - p.t > PRESENCE_TTL) presence.delete(id);
      else if (id !== device) others.push({ id: id.slice(0, 8), lat: p.lat, lng: p.lng, heading: p.heading });
    }
    res.json(others);
  });

  app.use(express.static('public'));
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = process.env.PORT || 3000;
  createApp({ dataPath: 'data/capsules.json' }).listen(port, () =>
    console.log(`Capsule Map on http://localhost:${port}`));
}
