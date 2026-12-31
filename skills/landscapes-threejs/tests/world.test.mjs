import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMERAS, heightAt } from '../templates/valley/src/world.js';

test('the valley exposes the approved hybrid camera presets', () => {
  assert.deepEqual(Object.keys(CAMERAS), ['hero', 'detail', 'wide', 'away', 'motion']);
  for (const preset of Object.values(CAMERAS)) {
    assert.equal(preset.position.length, 3);
    assert.equal(preset.target.length, 3);
    assert.ok(preset.fov > 0);
  }
});

test('terrain height is deterministic and finite', () => {
  const first = heightAt(12, -8);
  assert.equal(heightAt(12, -8), first);
  assert.ok(Number.isFinite(first));
});
