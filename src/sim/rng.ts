/**
 * Seeded deterministic PRNG (Mulberry32) and truncated normal sampler
 * for reproducible OPF bakery simulations.
 */

export type RngFn = () => number;

export function mulberry32(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Box-Muller normal sample with optional hard clamp to [min, max].
 */
export function sampleNormal(
  rng: RngFn,
  mean: number,
  stdDev: number,
  min?: number,
  max?: number
): number {
  let u1 = rng();
  let u2 = rng();
  if (u1 < 1e-7) u1 = 1e-7;
  if (u2 < 1e-7) u2 = 1e-7;
  const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  let value = mean + z0 * stdDev;
  if (min !== undefined && value < min) value = min;
  if (max !== undefined && value > max) value = max;
  return value;
}
