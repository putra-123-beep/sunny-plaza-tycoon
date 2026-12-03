// Seeded dice, so a run can be replayed exactly: same seed in,
// same shoppers, same trends, same day out. Nothing in the sim
// ever touches Math.random or the wall clock.

// mulberry32: small, fast, good enough for a plaza full of shoppers.
export function makeDice(seed) {
  let a = seed >>> 0;
  return function roll() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one entry from a list, weighted by the given weight function.
export function pickWeighted(dice, list, weightOf) {
  let total = 0;
  for (const item of list) total += weightOf(item);
  if (total <= 0) return list[0];
  let at = dice() * total;
  for (const item of list) {
    at -= weightOf(item);
    if (at <= 0) return item;
  }
  return list[list.length - 1];
}

// A short fingerprint of a world snapshot, for the determinism check:
// two runs with the same seed must hash alike, digit for digit.
export function hashSnapshot(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
