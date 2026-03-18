import * as THREE from 'three';
import { physicsToWorld } from './green.js';
import { addToScene, removeFromScene } from './scene.js';

let currentLines = [];
let scatterPoints = null;

/**
 * Draw the actual putt trajectory as a solid line.
 */
export function drawTrajectory(trajectory, color = 0xffff00, dashed = false) {
  const points = [];
  // Downsample for rendering — every 50th point is plenty for a smooth line
  const step = Math.max(1, Math.floor(trajectory.length / 500));
  for (let i = 0; i < trajectory.length; i += step) {
    const pt = trajectory[i];
    const world = physicsToWorld(pt.x, pt.y);
    world.z += 0.005; // slightly above green surface
    points.push(world);
  }
  // Always include last point
  const last = trajectory[trajectory.length - 1];
  const lastWorld = physicsToWorld(last.x, last.y);
  lastWorld.z += 0.005;
  points.push(lastWorld);

  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  let material;

  if (dashed) {
    material = new THREE.LineDashedMaterial({
      color,
      dashSize: 0.03,
      gapSize: 0.02,
      linewidth: 1,
      transparent: true,
      opacity: 0.5,
    });
  } else {
    material = new THREE.LineBasicMaterial({
      color,
      linewidth: 2,
    });
  }

  const line = new THREE.Line(geometry, material);
  if (dashed) line.computeLineDistances();

  addToScene(line);
  currentLines.push(line);
  return line;
}

/**
 * Draw Monte Carlo scatter dots.
 * @param {Array<{x: number, y: number, holed: boolean}>} results
 */
export function drawScatter(results) {
  clearScatter();

  const positions = [];
  const colors = [];
  const colorHoled = new THREE.Color(0x00ff00);
  const colorMissed = new THREE.Color(0xff3333);

  for (const r of results) {
    const world = physicsToWorld(r.x, r.y);
    world.z += 0.008;
    positions.push(world.x, world.y, world.z);
    const c = r.holed ? colorHoled : colorMissed;
    colors.push(c.r, c.g, c.b);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.015,
    vertexColors: true,
    sizeAttenuation: true,
  });

  scatterPoints = new THREE.Points(geometry, material);
  addToScene(scatterPoints);
}

export function clearTrajectories() {
  for (const line of currentLines) {
    removeFromScene(line);
    line.geometry.dispose();
    line.material.dispose();
  }
  currentLines = [];
}

export function clearScatter() {
  if (scatterPoints) {
    removeFromScene(scatterPoints);
    scatterPoints.geometry.dispose();
    scatterPoints.material.dispose();
    scatterPoints = null;
  }
}

export function clearAll() {
  clearTrajectories();
  clearScatter();
}
