import assert from 'node:assert/strict';
import test from 'node:test';
import { requireCoordinate, requirePositiveInteger, requirePositiveNumber } from '../utils/validation.js';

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
