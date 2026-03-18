import { simulate } from '../physics/simulation.js';
import { normalRandom } from '../physics/random.js';

self.onmessage = function (e) {
  const {
    speed,
    angle,
    speedStdDev,
    angleStdDev,
    slopePercent,
    clockPosition,
    stimpmeter,
    ballStart,
    holePos,
    count,
  } = e.data;

  const results = [];
  const trajectories = [];

  for (let i = 0; i < count; i++) {
    const sampledSpeed = Math.max(0.1, normalRandom(speed, speedStdDev));
    const sampledAngle = normalRandom(angle, angleStdDev);

    const result = simulate({
      speed: sampledSpeed,
      angle: sampledAngle,
      slopePercent,
      clockPosition,
      stimpmeter,
      ballStart,
      holePos,
    });

    results.push({
      x: result.finalPos.x,
      y: result.finalPos.y,
      holed: result.holed,
    });

    // Keep trajectory for envelope computation
    trajectories.push(result.trajectory);
  }

  // Compute spread envelope from all trajectories
  const envelope = computeEnvelope(trajectories);

  self.postMessage({ results, envelope });
};

/**
 * Compute the left/right boundary envelope from all trajectories.
 * Samples each trajectory at N evenly-spaced indices and finds
 * min-x / max-x at each sample point.
 */
function computeEnvelope(trajectories) {
  if (trajectories.length === 0) return null;

  const SAMPLES = 80;

  // Find the max trajectory length
  let maxLen = 0;
  for (const traj of trajectories) {
    if (traj.length > maxLen) maxLen = traj.length;
  }

  if (maxLen < 2) return null;

  const left = [];
  const right = [];

  for (let s = 0; s < SAMPLES; s++) {
    const idx = Math.min(Math.floor((s / (SAMPLES - 1)) * (maxLen - 1)), maxLen - 1);

    let minX = Infinity;
    let maxX = -Infinity;
    let sumY = 0;
    let minXY = 0;
    let maxXY = 0;

    for (const traj of trajectories) {
      // Clamp to trajectory length (use last point if shorter)
      const i = Math.min(idx, traj.length - 1);
      const pt = traj[i];

      if (pt.x < minX) {
        minX = pt.x;
        minXY = pt.y;
      }
      if (pt.x > maxX) {
        maxX = pt.x;
        maxXY = pt.y;
      }
      sumY += traj[i].y;
    }

    const avgY = sumY / trajectories.length;

    left.push({ x: minX, y: minXY });
    right.push({ x: maxX, y: maxXY });
  }

  return { left, right };
}
