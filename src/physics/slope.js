/**
 * Decompose slope % and clock position into forward/lateral components.
 *
 * Clock convention:
 *   6 o'clock = ball hitting directly uphill (forward = +slope)
 *  12 o'clock = ball hitting directly downhill (forward = -slope)
 *   3 o'clock = sidehill, ball breaks right (lateral = +slope)
 *   9 o'clock = sidehill, ball breaks left (lateral = -slope)
 *
 * @param {number} slopePercent - Slope as a percentage (e.g., 2 for 2%)
 * @param {number} clockPosition - Clock hour 1–12
 * @returns {{ forward: number, lateral: number }} slope components as decimals
 */
export function decomposeSlope(slopePercent, clockPosition) {
  const angleDeg = (clockPosition - 6) * 30;
  const angleRad = (angleDeg * Math.PI) / 180;
  const slope = slopePercent / 100;
  return {
    forward: slope * Math.cos(angleRad), // positive = uphill resistance
    lateral: slope * Math.sin(angleRad), // positive = breaks right
  };
}
