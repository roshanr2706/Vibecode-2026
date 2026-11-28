import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, makeNote, makeCapsule, isUnlocked, vote, nearby, publicView } from '../lib/capsules.js';

const UBC = { lat: 49.2606, lng: -123.2460 };
const north = m => ({ lat: UBC.lat + m / 111320, lng: UBC.lng });

test('distance ~100 m north', () => {
  const d = distanceMeters(UBC, north(100));
  assert.ok(Math.abs(d - 100) < 2, `got ${d}`);
});

test('empty note throws', () => {
  assert.throws(() => makeNote({ author: 'a', text: '   ', photo: null }, 0), /empty/);
});

test('note with only photo or only text is fine', () => {
  assert.equal(makeNote({ author: 'a', photo: 'data:x' }, 0).text, null);
  assert.equal(makeNote({ author: 'a', text: 'hi' }, 0).photo, null);
});

test('unlock delay bounds', () => {
  const a = makeCapsule({ ...UBC, owner: 'o', text: 'x' }, 1000, () => 0);
  const b = makeCapsule({ ...UBC, owner: 'o', text: 'x' }, 1000, () => 1);
  assert.equal(a.unlockAt - a.createdAt, 20000);
  assert.equal(b.unlockAt - b.createdAt, 60000);
  assert.equal(a.notes.length, 1);
});

test('isUnlocked', () => {
  const c = makeCapsule({ ...UBC, owner: 'o', text: 'x' }, 0, () => 0);
  assert.equal(isUnlocked(c, 0), false);
  assert.equal(isUnlocked(c, 20000), true);
});

test('one vote per device, delta 3 allowed, bad delta throws', () => {
  const n = makeNote({ author: 'a', text: 'hi' }, 0);
  assert.equal(vote(n, 'd1', 1), true);
  assert.equal(vote(n, 'd1', 1), false);
  assert.equal(n.votes, 1);
  assert.equal(vote(n, 'd2', 3), true);
  assert.equal(n.votes, 4);
  assert.throws(() => vote(n, 'd3', 7), /bad delta/);
});

test('nearby uses 40 m', () => {
  const c30 = makeCapsule({ ...north(30), owner: 'o', text: 'x' }, 0);
  const c50 = makeCapsule({ ...north(50), owner: 'o', text: 'x' }, 0);
  assert.deepEqual(nearby([c30, c50], UBC).map(c => c.id), [c30.id]);
});

test('publicView hides notes while locked and strips voters', () => {
  const c = makeCapsule({ ...UBC, owner: 'o', text: 'x' }, 0, () => 0);
  const locked = publicView(c, 0);
  assert.equal(locked.locked, true);
  assert.equal(locked.notes.length, 0);
  assert.equal(locked.noteCount, 1);
  assert.equal(locked.msLeft, 20000);
  const open = publicView(c, 20000);
  assert.equal(open.notes.length, 1);
  assert.equal('voters' in open.notes[0], false);
});
