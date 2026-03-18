import * as THREE from 'three';
import { BALL_DIAMETER } from '../physics/constants.js';
import { feetToMeters } from '../utils/units.js';
import { physicsToWorld } from './green.js';
import { onAnimate, offAnimate } from './scene.js';

const BALL_RADIUS = feetToMeters(BALL_DIAMETER / 2);

let ballMesh;
let animationState = null;

export function createBall() {
  const geometry = new THREE.SphereGeometry(BALL_RADIUS, 16, 16);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.05,
    emissive: 0x222222,
  });
  ballMesh = new THREE.Mesh(geometry, material);
  ballMesh.castShadow = true;

  // Start at origin, raised by ball radius
  const pos = physicsToWorld(0, 0);
  ballMesh.position.copy(pos);
  ballMesh.position.z += BALL_RADIUS;

  return ballMesh;
}

export function setBallPosition(px, py) {
  if (!ballMesh) return;
  const pos = physicsToWorld(px, py);
  ballMesh.position.copy(pos);
  ballMesh.position.z += BALL_RADIUS;
}

/**
 * Animate the ball along a trajectory.
 * @param {Array} trajectory - Array of {x, y, t} points
 * @param {number} playbackSpeed - Multiplier (1 = realtime, 2 = 2x speed)
 * @returns {Promise} resolves when animation completes
 */
export function animateBall(trajectory, playbackSpeed = 1) {
  return new Promise((resolve) => {
    if (animationState) {
      offAnimate(animationState.tick);
      animationState = null;
    }

    let startTime = null;
    let index = 0;
    const totalTime = trajectory[trajectory.length - 1].t - trajectory[0].t;

    function tick() {
      if (startTime === null) startTime = performance.now();
      const elapsed = ((performance.now() - startTime) / 1000) * playbackSpeed;
      const targetT = trajectory[0].t + elapsed;

      // Advance index to match current time
      while (index < trajectory.length - 1 && trajectory[index + 1].t <= targetT) {
        index++;
      }

      const pt = trajectory[index];
      setBallPosition(pt.x, pt.y);

      if (index >= trajectory.length - 1 || elapsed >= totalTime) {
        offAnimate(tick);
        animationState = null;
        resolve();
      }
    }

    animationState = { tick };
    onAnimate(tick);
  });
}

export function getBallMesh() {
  return ballMesh;
}
