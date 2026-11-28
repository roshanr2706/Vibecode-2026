import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { load, save } from '../lib/store.js';

const tmp = () => path.join(os.tmpdir(), `cm-${Math.random().toString(36).slice(2)}`, 'caps.json');

test('load missing file returns []', () => {
  assert.deepEqual(load(tmp()), []);
});

test('save then load round-trips', () => {
  const p = tmp();
  save(p, [{ id: 'a' }]);
  assert.deepEqual(load(p), [{ id: 'a' }]);
});
