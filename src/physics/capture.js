import { CAPTURE_RADIUS, CAPTURE_MAX_SPEED } from './constants.js';

/**
 * Check if the ball is captured by the hole.
 * @param {number} bx - Ball x position (ft)
 * @param {number} by - Ball y position (ft)
 * @param {number} hx - Hole x position (ft)
 * @param {number} hy - Hole y position (ft)
 * @param {number} speed - Ball speed (ft/s)
 * @returns {boolean}
 */
export function isCaptured(bx, by, hx, hy, speed) {
  const dx = bx - hx;
  const dy = by - hy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist < CAPTURE_RADIUS && speed < CAPTURE_MAX_SPEED;
}
