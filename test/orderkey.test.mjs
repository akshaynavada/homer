// Unit tests for fractional order keys (binder reordering).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { between, keyBetween, resequence } from '../src/core/orderkey.js';

test('between returns a key strictly between its bounds', () => {
  for (const [a, b] of [['', 'a'], ['a', 'b'], ['a', 'z'], ['A0', 'A1'], ['0', 'z']]) {
    const k = between(a, b);
    assert.ok(k !== null, `expected a key between ${a} and ${b}`);
    assert.ok(k > a && k < b, `${k} not in (${a}, ${b})`);
  }
});

test('between rejects empty or inverted ranges', () => {
  assert.equal(between('b', 'a'), null);
  assert.equal(between('a', 'a'), null);
  assert.equal(between('a', ''), null);
});

test('repeated inserts at the same spot stay ordered', () => {
  let lo = 'a';
  const hi = 'b';
  for (let i = 0; i < 50; i++) {
    const k = keyBetween(lo, hi);
    assert.ok(k > lo && k < hi);
    lo = k;
  }
});

test('resequence keeps order for small sibling lists', () => {
  const keys = resequence(new Array(15).fill(''));
  assert.equal(keys.length, 15);
  assert.deepEqual([...keys].sort(), keys);
  assert.equal(new Set(keys).size, keys.length);
});

test('resequence keeps order for large sibling lists', { todo: 'known bug: keys wrap around the alphabet after 16 siblings' }, () => {
  const keys = resequence(new Array(40).fill(''));
  assert.deepEqual([...keys].sort(), keys);
});
