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

test('resequence keeps order for large sibling lists', () => {
  const keys = resequence(new Array(40).fill(''));
  assert.deepEqual([...keys].sort(), keys);
});

// Sizes exercised by the resequence acceptance tests below.
const RESEQUENCE_SIZES = [0, 1, 2, 16, 17, 62, 63, 500, 5000];

test('resequence returns exactly n keys for every tested size', () => {
  for (const n of RESEQUENCE_SIZES) {
    const keys = resequence(new Array(n).fill(''));
    assert.equal(keys.length, n, `expected ${n} keys, got ${keys.length}`);
  }
});

test('resequenced keys are unique', () => {
  for (const n of RESEQUENCE_SIZES) {
    const keys = resequence(new Array(n).fill(''));
    assert.equal(new Set(keys).size, keys.length, `duplicate keys for n=${n}`);
  }
});

test('resequenced keys are in strictly increasing order', () => {
  for (const n of RESEQUENCE_SIZES) {
    const keys = resequence(new Array(n).fill(''));
    for (let i = 1; i < keys.length; i++) {
      assert.ok(keys[i] > keys[i - 1], `not strictly increasing at index ${i} for n=${n}`);
    }
  }
});

test('resequenced keys leave room between every adjacent pair', () => {
  for (const n of RESEQUENCE_SIZES) {
    const keys = resequence(new Array(n).fill(''));
    for (let i = 0; i + 1 < keys.length; i++) {
      const mid = keyBetween(keys[i], keys[i + 1]);
      assert.ok(mid !== null, `no room between ${keys[i]} and ${keys[i + 1]} for n=${n}`);
      assert.ok(mid > keys[i] && mid < keys[i + 1], `${mid} not between ${keys[i]} and ${keys[i + 1]}`);
    }
  }
});

test('resequenced keys leave room before the first key', () => {
  for (const n of RESEQUENCE_SIZES) {
    if (n === 0) continue;
    const keys = resequence(new Array(n).fill(''));
    const before = keyBetween('', keys[0]);
    assert.ok(before !== null, `no room before first key for n=${n}`);
    assert.ok(before < keys[0], `${before} not before ${keys[0]}`);
  }
});
