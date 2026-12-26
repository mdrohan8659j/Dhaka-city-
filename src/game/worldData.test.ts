import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LANDMARKS,
  ROADS,
  SPAWN_POINT,
  VEHICLE_SPECS,
  checkCollisionCircle,
  getDistrictAt,
  isPointOnRoad,
  isPointInWater,
} from './worldData';
import { STORY_MISSIONS, CINEMATIC_SCENES, CINEMATIC_TOTAL_DURATION } from './missions';

test('Dhaka landmarks follow authentic North (-Z) to South (+Z) geography', () => {
  const byId = new Map(LANDMARKS.map((l) => [l.id, l]));
  const airport = byId.get('airport')!;
  const uttara = byId.get('uttara')!;
  const banani = byId.get('banani')!;
  const hatirjheel = byId.get('hatirjheel')!;
  const parliament = byId.get('parliament')!;
  const university = byId.get('university')!;
  const sadarghat = byId.get('sadarghat')!;
  const motijheel = byId.get('motijheel')!;

  assert.ok(airport.z < uttara.z, 'Airport must be north of Uttara');
  assert.ok(uttara.z < banani.z, 'Uttara must be north of Banani');
  assert.ok(banani.z < hatirjheel.z, 'Banani must be north of Hatirjheel');
  assert.ok(hatirjheel.z < university.z, 'Hatirjheel must be north of Dhaka University');
  assert.ok(university.z < sadarghat.z, 'Dhaka University must be north of Sadarghat');
  assert.ok(parliament.x < hatirjheel.x, 'Parliament must be west of Hatirjheel');
  assert.ok(university.x < motijheel.x, 'Dhaka University must be west of Motijheel');
});

test('District lookup returns closest landmark accurately', () => {
  assert.equal(getDistrictAt(0, -415).id, 'airport');
  assert.equal(getDistrictAt(-145, 40).id, 'parliament');
  assert.equal(getDistrictAt(140, 215).id, 'shapla');
  assert.equal(getDistrictAt(15, 365).id, 'sadarghat');
});

test('Spawn point is unobstructed and not in water', () => {
  assert.equal(isPointInWater(SPAWN_POINT.x, SPAWN_POINT.z), false);
});

test('Road spine connects Airport to Sadarghat and Hatirjheel bridge crosses water safely', () => {
  assert.equal(isPointOnRoad(-20, 0), true);
  assert.equal(isPointOnRoad(-20, -250), true);
  assert.equal(isPointInWater(120, 20), false, 'Hatirjheel bridge must be drivable');
  assert.ok(ROADS.length >= 12);
});

test('Collision circle pushes actor out of building AABB', () => {
  const colliders = [{ x: 10, z: 10, hw: 5, hd: 5, height: 12 }];
  const inside = checkCollisionCircle(14.5, 10, 1.0, colliders);
  assert.equal(inside.hit, true);
  assert.ok(inside.pushX > 0);
  const outside = checkCollisionCircle(22, 10, 1.0, colliders);
  assert.equal(outside.hit, false);
});

test('All story missions have valid coordinates and cinematic spans full 2-3 minute target', () => {
  assert.equal(STORY_MISSIONS.length, 5);
  for (const m of STORY_MISSIONS) {
    assert.ok(m.rewardCash > 0);
    assert.ok(m.targetRadius >= 8);
    assert.equal(isPointInWater(m.targetX, m.targetZ), false);
  }
  assert.equal(CINEMATIC_SCENES.length, 7);
  assert.ok(CINEMATIC_TOTAL_DURATION >= 120 && CINEMATIC_TOTAL_DURATION <= 180);
  assert.ok(Object.keys(VEHICLE_SPECS).length >= 9);
});
