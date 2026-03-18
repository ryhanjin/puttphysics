/**
 * Generate a normally distributed random number using Box-Muller transform.
 * @param {number} mean
 * @param {number} stdDev
 * @returns {number}
 */
export function normalRandom(mean, stdDev) {
  if (stdDev === 0) return mean;
  const u1 = Math.random();
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * stdDev;
}
