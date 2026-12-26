import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultSave, sanitizeSaveState } from './saveSystem';

test('createDefaultSave starts on playable Dhaka state with Bengali default', () => {
  const s = createDefaultSave('high');
  assert.equal(s.selectedCharacter, 'arafat');
  assert.equal(s.cinematicCompleted, false);
  assert.equal(s.settings.language, 'bn');
  assert.equal(s.settings.graphics, 'high');
  assert.equal(s.health, 100);
});

test('sanitizeSaveState clamps malicious/corrupt values and strips invalid IDs', () => {
  const dirty = {
    selectedCharacter: 'hacker_npc',
    selectedVehicle: 'rocket_ship',
    position: { x: 999999, y: -50, z: -999999 },
    health: -10,
    stamina: 500,
    money: 9999999999999,
    completedMissions: Array.from({ length: 100 }, (_, i) => `m_${i}`),
    visitedDistricts: ['bad id!!', 'hatirjheel', 'hatirjheel'],
    weather: 'acid_rain',
    settings: { graphics: 'extreme', language: 'xx', touchScale: 99, cameraSensitivity: -5 },
  };
  const clean = sanitizeSaveState(dirty);
  assert.equal(clean.selectedCharacter, 'arafat');
  assert.equal(clean.selectedVehicle, 'sedan');
  assert.equal(clean.position.x, 360);
  assert.equal(clean.position.y, 0);
  assert.equal(clean.health, 1);
  assert.equal(clean.stamina, 100);
  assert.equal(clean.money, 99999999);
  assert.equal(clean.completedMissions.length, 20);
  assert.deepEqual(clean.visitedDistricts, ['badid', 'hatirjheel']);
  assert.equal(clean.weather, 'sunny');
  assert.equal(clean.settings.graphics, 'high');
  assert.equal(clean.settings.touchScale, 1.35);
  assert.equal(clean.settings.cameraSensitivity, 0.4);
});

test('sanitizeSaveState handles null and non-object inputs gracefully', () => {
  const a = sanitizeSaveState(null);
  const b = sanitizeSaveState('corrupt');
  assert.equal(a.version, 1);
  assert.equal(b.version, 1);
});
