import assert from 'node:assert/strict';
import test from 'node:test';
import { estimateDistanceKm } from '../../shared/route.js';

test('route distance is zero for identical coordinates and symmetric for a route', () => {
  const pickup = { latitude: 12.9784, longitude: 77.6408 };
  const dropoff = { latitude: 12.9756, longitude: 77.6066 };

  assert.equal(estimateDistanceKm(pickup, pickup), 0);
  assert.equal(estimateDistanceKm(pickup, dropoff), estimateDistanceKm(dropoff, pickup));
  assert.ok(estimateDistanceKm(pickup, dropoff) > 0);
});

test('route distance rounds to one decimal kilometre', () => {
  const distance = estimateDistanceKm(
    { latitude: 0, longitude: 0 },
    { latitude: 0, longitude: 1 },
  );

  assert.equal(distance, 111.2);
});
