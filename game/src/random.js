// A tiny seeded random source, so the valley, the clouds and every staged
// screenshot scene are the same on every run of the same seed.

/** Mulberry32: a small, fast seeded generator with a long period. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A smooth value-noise field over one dimension, built from a seeded table. */
export function makeNoise1D(seed, size = 256) {
  const rng = makeRng(seed);
  const table = new Float64Array(size);
  for (let i = 0; i < size; i += 1) table[i] = rng() * 2 - 1;
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x) {
    const xi = Math.floor(x);
    const xf = x - xi;
    const a = table[((xi % size) + size) % size];
    const b = table[(((xi + 1) % size) + size) % size];
    return a + (b - a) * smooth(xf);
  };
}

/** Pick one entry of `list` with the seeded generator. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
