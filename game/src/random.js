// Starlight Survey — deterministic seeded randomness.
// The sector is generated from one seed, so a given seed always builds the
// same stars, asteroids and nebulae. The game itself may use Math.random for
// cosmetic particles, but nothing that decides the sector does.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Small string hash, so a seed word also works as a numeric seed.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Pick a value in [min, max) from a seeded rng.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick a whole number in [min, max] from a seeded rng.
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one entry from an array with a seeded rng.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
