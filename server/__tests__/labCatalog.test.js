import assert from 'node:assert/strict';
import test from 'node:test';
import { labQueries } from '../labCatalog.js';

test('Database Lab exposes only unique, single-statement read queries', () => {
  const ids = labQueries.map((query) => query.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const query of labQueries) {
    assert.match(query.sql.trim(), /^SELECT\b/i, `${query.id} should begin with SELECT`);
    assert.doesNotMatch(query.sql, /;\s*\S/, `${query.id} should not contain a second statement`);
    assert.doesNotMatch(query.sql, /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|CALL|REPLACE)\b/i);
  }
});

test('query catalog includes the required joins, aggregates, and analytical examples', () => {
  const sql = labQueries.map((query) => query.sql).join('\n');
  assert.match(sql, /\bINNER JOIN\b|\bJOIN\b/i);
  assert.match(sql, /\bLEFT JOIN\b/i);
  assert.match(sql, /\bRIGHT JOIN\b/i);
  assert.match(sql, /\bGROUP BY\b/i);
  assert.match(sql, /\bHAVING\b/i);
  assert.match(sql, /\bAVG\b/i);
  assert.match(sql, /\bMAX\b/i);
});
