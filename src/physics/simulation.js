import {
  GRAVITY,
  STIMP_EXIT_VELOCITY,
  TIMESTEP,
  ROTATIONAL_FACTOR,
  MIN_SPEED,
} from './constants.js';
import { decomposeSlope } from './slope.js';
import { isCaptured } from './capture.js';

/**
 * Run a single putt simulation.
 *
 * @param {object} params
 * @param {number} params.speed       - Initial ball speed (ft/s)
 * @param {number} params.angle       - Aim angle in degrees (0 = straight at hole, positive = right)
 * @param {number} params.slopePercent - Slope percentage
 * @param {number} params.clockPosition - Clock position 1-12
 * @param {number} params.stimpmeter  - Stimpmeter reading (ft)
 * @param {{ x: number, y: number }} params.ballStart  - Ball start position (ft)
 * @param {{ x: number, y: number }} params.holePos    - Hole position (ft)
 * @returns {{ trajectory: Array, ghostTrajectory: Array|null, holed: boolean, finalPos: {x,y} }}
 */
export function simulate(params) {
  const {
    speed,
    angle,
    slopePercent,
    clockPosition,
    stimpmeter,
    ballStart,
    holePos,
  } = params;

  // Friction deceleration magnitude (constant for a given green speed)
  const aFriction = (STIMP_EXIT_VELOCITY * STIMP_EXIT_VELOCITY) / (2 * stimpmeter);

  // Slope components
  const { forward, lateral } = decomposeSlope(slopePercent, clockPosition);

  // Gravity acceleration components (constant)
  const axGravity = ROTATIONAL_FACTOR * GRAVITY * lateral;
  const ayGravity = -ROTATIONAL_FACTOR * GRAVITY * forward;

  // Initial velocity from speed + angle
  const angleRad = (angle * Math.PI) / 180;
  let vx = speed * Math.sin(angleRad);
  let vy = speed * Math.cos(angleRad);
  let x = ballStart.x;
  let y = ballStart.y;

  const trajectory = [{ x, y, t: 0, vx, vy }];
  let holed = false;
  let t = 0;
  const maxTime = 30; // safety cap

  while (t < maxTime) {
    t += TIMESTEP;
    const v = Math.sqrt(vx * vx + vy * vy);
    if (v < MIN_SPEED) break;

    // Friction opposes velocity direction
    const axFric = -aFriction * (vx / v);
    const ayFric = -aFriction * (vy / v);

    // Total acceleration
    const ax = axFric + axGravity;
    const ay = ayFric + ayGravity;

    // Euler integration
    vx += ax * TIMESTEP;
    vy += ay * TIMESTEP;

    // Prevent friction from reversing velocity direction (clamp to zero)
    const vNew = Math.sqrt(vx * vx + vy * vy);
    if (vNew < MIN_SPEED) {
      // Check if gravity alone would keep the ball moving
      const gravSpeed = Math.sqrt(axGravity * axGravity + ayGravity * ayGravity);
      if (gravSpeed < aFriction) {
        break; // friction overcomes gravity, ball stops
      }
    }

    x += vx * TIMESTEP;
    y += vy * TIMESTEP;

    trajectory.push({ x, y, t, vx, vy });

    // Check hole capture
    if (isCaptured(x, y, holePos.x, holePos.y, vNew)) {
      holed = true;
      break;
    }
  }

  // Ghost trajectory: continue from capture point (or null if not holed)
  let ghostTrajectory = null;
  if (holed) {
    ghostTrajectory = continueWithoutHole(
      trajectory[trajectory.length - 1],
      aFriction,
      axGravity,
      ayGravity
    );
  }

  const lastPt = trajectory[trajectory.length - 1];
  return {
    trajectory,
    ghostTrajectory,
    holed,
    finalPos: { x: lastPt.x, y: lastPt.y },
  };
}

/**
 * Continue simulation from a point, ignoring the hole.
 */
function continueWithoutHole(startPt, aFriction, axGravity, ayGravity) {
  let { x, y, vx, vy } = startPt;
  let t = startPt.t;
  const ghost = [{ x, y, t, vx, vy }];
  const maxTime = t + 30;

  while (t < maxTime) {
    t += TIMESTEP;
    const v = Math.sqrt(vx * vx + vy * vy);
    if (v < MIN_SPEED) break;

    const axFric = -aFriction * (vx / v);
    const ayFric = -aFriction * (vy / v);
    const ax = axFric + axGravity;
    const ay = ayFric + ayGravity;

    vx += ax * TIMESTEP;
    vy += ay * TIMESTEP;

    const vNew = Math.sqrt(vx * vx + vy * vy);
    if (vNew < MIN_SPEED) {
      const gravSpeed = Math.sqrt(axGravity * axGravity + ayGravity * ayGravity);
      if (gravSpeed < aFriction) break;
    }

    x += vx * TIMESTEP;
    y += vy * TIMESTEP;
    ghost.push({ x, y, t, vx, vy });
  }

  return ghost;
}
