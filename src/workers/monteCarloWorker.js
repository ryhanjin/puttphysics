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
  }

  self.postMessage({ results });
};
