import assert from 'node:assert/strict';
import test from 'node:test';
import { requireCoordinate, requirePositiveInteger, requirePositiveNumber } from '../utils/validation.js';
import { validateLocation } from '../utils/tracking.js';

test('positive integer validation rejects decimals, zero, and non-numeric values', () => {
  assert.equal(requirePositiveInteger('42', 'ID'), 42);
  for (const value of ['1.5', '0', '-2', 'not-a-number']) {
    assert.throws(() => requirePositiveInteger(value, 'ID'), { status: 400 });
  }
});

test('distance validation accepts decimals but enforces configured bounds', () => {
  assert.equal(requirePositiveNumber('8.4', 'Distance', 100), 8.4);
  assert.throws(() => requirePositiveNumber('0', 'Distance'), { status: 400 });
  assert.throws(() => requirePositiveNumber('101', 'Distance', 100), { status: 400 });
});

test('coordinate validation enforces latitude and longitude ranges', () => {
  assert.equal(requireCoordinate('12.97', 'Latitude', -90, 90), 12.97);
  assert.throws(() => requireCoordinate('120', 'Latitude', -90, 90), { status: 400 });
});

test('tracking location validation accepts a valid sample and rejects invalid telemetry', () => {
  assert.deepEqual(validateLocation({
    latitude: '12.9716',
    longitude: 77.5946,
    speed: 35,
    heading: 180,
  }), {
    latitude: 12.9716,
    longitude: 77.5946,
    speed: 35,
    heading: 180,
  });
  for (const location of [
    { latitude: 91, longitude: 0, speed: 0, heading: 0 },
    { latitude: 0, longitude: -181, speed: 0, heading: 0 },
    { latitude: 0, longitude: 0, speed: 251, heading: 0 },
    { latitude: 0, longitude: 0, speed: 0, heading: 360 },
  ]) {
    assert.throws(() => validateLocation(location), { status: 400 });
  }
});
