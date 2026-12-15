// Fractional indexing ("order keys") for binder reorder without collisions.
// Keys are plain strings ordered lexicographically; moving an item writes
// only a small delta. When two adjacent keys admit no character between
// them we re-space the whole sibling list so there is always room.

// A compact, ordered alphabet. '-' sorts before digits/letters.
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const FIRST = ALPHABET[0];
const LAST = ALPHABET[ALPHABET.length - 1];

// Return a string strictly between `a` and `b`, or null if none exists.
// `a` may be '' (treated as the smallest possible key).
export function between(a, b) {
  if (!a) a = '';
  if (!b) return null;
  if (a >= b) return null;
  const ca = a.charCodeAt(a.length - 1);
  const cb = b.charCodeAt(0);
  if (cb > ca + 1) {
    const mid = String.fromCharCode(Math.floor((ca + cb) / 2));
    const candidate = a + mid;
    if (candidate < b) return candidate;
  }
  // Otherwise append a mid-alphabet char to `a`; still must be < b.
  const candidate = a + ALPHABET[(ALPHABET.length >> 1)];
  return candidate < b ? candidate : null;
}

// Assign a fresh orderKey for a node inserted between `prevKey` and `nextKey`
// within the same parent. Returns null when no gap exists (caller should
// resequence). Keys are lexicographically ordered.
export function keyBetween(prevKey, nextKey) {
  const mid = between(prevKey || '', nextKey || '');
  if (mid !== null) return mid;
  return null;
}

// Re-space an ordered list of sibling keys so every neighbour has room.
// Returns an array of keys, one per input position, in order.
export function resequence(keys) {
  const n = keys.length;
  if (n === 0) return [];
  const width = toBase62(n).length;
  return keys.map((_, i) => 'a' + toBase62(i + 1).padStart(width, '0'));
}

function toBase62(num) {
  let s = '';
  do { s = ALPHABET[num % ALPHABET.length] + s; num = Math.floor(num / ALPHABET.length); } while (num > 0);
  return s;
}