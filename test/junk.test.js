import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCapsule } from '../lib/capsules.js';
import { junkFor } from '../lib/junk.js';

const UBC = { lat: 49.2606, lng: -123.2460 };
const north = m => ({ lat: UBC.lat + m / 111320, lng: UBC.lng });
const cap = m => makeCapsule({ ...north(m), owner: 'o', text: 'x' }, 0);

test('2 capsules 10 m apart -> no junk', () => {
  assert.deepEqual(junkFor([cap(0), cap(10)], 0), []);
});

test('3 capsules within 20 m -> one junk capsule', () => {
  const caps = [cap(0), cap(10), cap(20)];
  const junk = junkFor(caps, 0);
  assert.equal(junk.length, 1);
  const [j] = junk;
  assert.equal(j.id, 'junk-' + caps[0].id);
  assert.equal(j.owner, 'year-2087');
  assert.equal(j.unlockAt, 0);
  assert.ok(j.notes.length >= 1 && j.notes.length <= 3, `notes ${j.notes.length}`);
  assert.ok(Math.abs(j.lat - north(10).lat) < 1e-9, 'centroid');
});

test('3 capsules 200 m apart -> no junk', () => {
  assert.deepEqual(junkFor([cap(0), cap(200), cap(400)], 0), []);
});

test('same input -> same note texts', () => {
  const caps = [cap(0), cap(10), cap(20)];
  const texts = () => junkFor(caps, 0)[0].notes.map(n => n.text);
  assert.deepEqual(texts(), texts());
});
