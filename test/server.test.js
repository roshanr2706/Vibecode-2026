import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { createApp } from '../server.js';

let server, base, dataPath, clock = 0;
before(async () => {
  dataPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cm-')), 'caps.json');
  const app = createApp({ dataPath, now: () => clock });
  server = app.listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('capsule lifecycle', async () => {
  let r = await post('/api/capsules', { lat: 49.26, lng: -123.246, owner: 'A' });
  assert.equal(r.status, 400);

  r = await post('/api/capsules', { lat: 49.26, lng: -123.246, owner: 'A', text: 'hello future' });
  assert.equal(r.status, 201);
  const cap = await r.json();
  assert.equal(cap.locked, true);

  r = await post(`/api/capsules/${cap.id}/notes`, { author: 'B', text: 'yo' });
  assert.equal(r.status, 403);

  clock = 60000;
  r = await post(`/api/capsules/${cap.id}/notes`, { author: 'B', text: 'yo' });
  assert.equal(r.status, 201);
  const opened = await r.json();
  assert.equal(opened.notes.length, 2);

  const noteId = opened.notes[0].id;
  r = await post(`/api/capsules/${cap.id}/notes/${noteId}/vote`, { device: 'B', delta: 1 });
  assert.deepEqual(await r.json(), { votes: 1, counted: true });
  r = await post(`/api/capsules/${cap.id}/notes/${noteId}/vote`, { device: 'B', delta: 1 });
  assert.deepEqual(await r.json(), { votes: 1, counted: false });
  r = await post(`/api/capsules/${cap.id}/notes/${noteId}/vote`, { device: 'C', delta: 7 });
  assert.equal(r.status, 400);

  r = await post('/api/capsules/nope/notes', { author: 'B', text: 'x' });
  assert.equal(r.status, 404);

  const list = await (await fetch(base + '/api/capsules')).json();
  assert.equal(list.length, 1);
});

test('3 capsules close together -> junk listed, read-only', async () => {
  for (const m of [100, 105, 110]) {
    const r = await post('/api/capsules', { lat: 49.27 + m / 111320, lng: -123.246, owner: 'J', text: 'x' });
    assert.equal(r.status, 201);
  }
  const list = await (await fetch(base + '/api/capsules')).json();
  const junk = list.filter(c => c.owner === 'year-2087');
  assert.equal(junk.length, 1);
  assert.equal(junk[0].locked, false);
  assert.ok(junk[0].notes.length >= 1);
  let r = await post(`/api/capsules/${junk[0].id}/notes`, { author: 'B', text: 'yo' });
  assert.equal(r.status, 404);
  r = await post(`/api/capsules/${junk[0].id}/notes/${junk[0].notes[0].id}/vote`, { device: 'B', delta: 1 });
  assert.equal(r.status, 404);
});

test('debug capsule is unlocked immediately', async () => {
  let r = await post('/api/debug/capsule', { lat: 49.25, lng: -123.24 });
  assert.equal(r.status, 201);
  const cap = await r.json();
  assert.equal(cap.locked, false);
  assert.equal(cap.notes.length, 1);
  r = await post('/api/debug/capsule', { lat: 'x', lng: 1 });
  assert.equal(r.status, 400);
});

test('list omits photos (hasPhoto flag); single capsule route returns them', async () => {
  const photo = 'data:image/jpeg;base64,' + 'A'.repeat(5000);
  let r = await post('/api/capsules', { lat: 10, lng: 10, owner: 'P', text: 'pic', photo });
  assert.equal(r.status, 201);
  const cap = await r.json();
  clock = cap.unlockAt; // unlock it

  const list = await (await fetch(base + '/api/capsules')).json();
  const listed = list.find(c => c.id === cap.id);
  assert.equal(listed.notes[0].photo, null);
  assert.equal(listed.notes[0].hasPhoto, true);
  assert.equal(listed.notes[0].text, 'pic');
  assert.ok(!JSON.stringify(list).includes('AAAAAAAAAA'), 'no photo bytes in the list');

  r = await fetch(`${base}/api/capsules/${cap.id}`);
  assert.equal(r.status, 200);
  const full = await r.json();
  assert.equal(full.notes[0].photo, photo);
  assert.equal(full.notes[0].hasPhoto, true);

  r = await fetch(`${base}/api/capsules/nope`);
  assert.equal(r.status, 404);
});

test('opening archives a capsule for everyone for 5 minutes', async () => {
  clock = 10_000_000;
  let r = await post('/api/debug/capsule', { lat: 49.3, lng: -123.3, text: 'archive me' });
  const cap = await r.json();

  r = await post(`/api/capsules/${cap.id}/open`, {});
  assert.equal(r.status, 200);
  const opened = await r.json();
  assert.equal(opened.notes.length, 1, 'opener sees the notes');
  assert.equal(opened.archived, true);

  r = await post(`/api/capsules/${cap.id}/open`, {});
  assert.equal(r.status, 423, 'second opener is turned away');

  let listed = (await (await fetch(base + '/api/capsules')).json()).find(c => c.id === cap.id);
  assert.equal(listed.archived, true);
  assert.equal(listed.notes.length, 0, 'archived notes are hidden from the list');
  assert.equal(listed.archivedMsLeft, 5 * 60 * 1000);

  clock += 5 * 60 * 1000;
  listed = (await (await fetch(base + '/api/capsules')).json()).find(c => c.id === cap.id);
  assert.equal(listed.archived, false);
  r = await post(`/api/capsules/${cap.id}/open`, {});
  assert.equal(r.status, 200, 'opens again after the archive ends');
});

test('junk capsules archive too (in memory)', async () => {
  clock = 20_000_000;
  for (const m of [0, 5, 10]) await post('/api/debug/capsule', { lat: 49.31 + m / 111320, lng: -123.31 });
  const junk = (await (await fetch(base + '/api/capsules')).json()).find(c => c.owner === 'year-2087' && Math.abs(c.lat - 49.31) < 0.001);
  let r = await post(`/api/capsules/${junk.id}/open`, {});
  assert.equal(r.status, 200);
  r = await post(`/api/capsules/${junk.id}/open`, {});
  assert.equal(r.status, 423);
});

test('opening a locked capsule is refused', async () => {
  clock = 30_000_000;
  const cap = await (await post('/api/capsules', { lat: 49.32, lng: -123.32, owner: 'Z', text: 'wait' })).json();
  const r = await post(`/api/capsules/${cap.id}/open`, {});
  assert.equal(r.status, 403);
});
