import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { physicsToWorld } from './green.js';
import { addToScene, removeFromScene } from './scene.js';

let currentLines = [];
let scatterPoints = null;
let aimLineMesh = null;
let envelopeMesh = null;

function getResolution() {
  return new THREE.Vector2(window.innerWidth, window.innerHeight);
}

/**
 * Draw the actual putt trajectory as a thick line.
 */
export function drawTrajectory(trajectory, color = 0xFFEA00, dashed = false) {
  const positions = [];
  const step = Math.max(1, Math.floor(trajectory.length / 500));
  for (let i = 0; i < trajectory.length; i += step) {
    const pt = trajectory[i];
    const world = physicsToWorld(pt.x, pt.y);
    world.z += 0.005;
    positions.push(world.x, world.y, world.z);
  }
  const last = trajectory[trajectory.length - 1];
  const lastWorld = physicsToWorld(last.x, last.y);
  lastWorld.z += 0.005;
  positions.push(lastWorld.x, lastWorld.y, lastWorld.z);

  const geometry = new LineGeometry();
  geometry.setPositions(positions);

  const material = new LineMaterial({
    color,
    linewidth: dashed ? 3 : 4, // pixels
    resolution: getResolution(),
    dashed,
    dashScale: dashed ? 40 : 1,
    dashSize: dashed ? 1 : 1,
    gapSize: dashed ? 0.6 : 0,
    transparent: dashed,
    opacity: dashed ? 0.45 : 1,
    worldUnits: false,
  });

  const line = new Line2(geometry, material);
  line.computeLineDistances();

  addToScene(line);
  currentLines.push(line);
  return line;
}

/**
 * Draw / update the persistent aim line (ball → aim target).
 * @param {object} ballPos - {x, y} in physics feet
 * @param {object} aimTarget - {x, y} in physics feet
 */
export function updateAimLine(ballPos, aimTarget) {
  // Remove old
  if (aimLineMesh) {
    removeFromScene(aimLineMesh);
    aimLineMesh.geometry.dispose();
    aimLineMesh.material.dispose();
    aimLineMesh = null;
  }

  const start = physicsToWorld(ballPos.x, ballPos.y);
  start.z += 0.004;
  const end = physicsToWorld(aimTarget.x, aimTarget.y);
  end.z += 0.004;

  const geometry = new LineGeometry();
  geometry.setPositions([start.x, start.y, start.z, end.x, end.y, end.z]);

  const material = new LineMaterial({
    color: 0xFF4081,
    linewidth: 3, // pixels
    resolution: getResolution(),
    dashed: true,
    dashScale: 50,
    dashSize: 1,
    gapSize: 0.7,
    transparent: true,
    opacity: 0.8,
    worldUnits: false,
  });

  aimLineMesh = new Line2(geometry, material);
  aimLineMesh.computeLineDistances();
  addToScene(aimLineMesh);
}

/**
 * Draw Monte Carlo scatter dots.
 */
export function drawScatter(results) {
  clearScatter();

  const positions = [];
  const colors = [];
  const colorHoled = new THREE.Color(0x69F0AE);
  const colorMissed = new THREE.Color(0xFF4081);

  for (const r of results) {
    const world = physicsToWorld(r.x, r.y);
    world.z += 0.008;
    positions.push(world.x, world.y, world.z);
    const c = r.holed ? colorHoled : colorMissed;
    colors.push(c.r, c.g, c.b);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.04,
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

/**
 * Draw a filled spread envelope from Monte Carlo trajectory boundaries.
 * @param {{ left: Array<{x,y}>, right: Array<{x,y}> }} envelope
 */
export function drawSpreadEnvelope(envelope) {
  clearEnvelope();
  if (!envelope || !envelope.left || !envelope.right) return;

  const { left, right } = envelope;
  const n = left.length;
  if (n < 2) return;

  // Build triangle strip: for each index i, two vertices (left[i], right[i])
  const vertices = new Float32Array(n * 2 * 3);
  for (let i = 0; i < n; i++) {
    const lw = physicsToWorld(left[i].x, left[i].y);
    const rw = physicsToWorld(right[i].x, right[i].y);
    const z = 0.003;

    // Left vertex
    vertices[i * 6 + 0] = lw.x;
    vertices[i * 6 + 1] = lw.y;
    vertices[i * 6 + 2] = lw.z + z;
    // Right vertex
    vertices[i * 6 + 3] = rw.x;
    vertices[i * 6 + 4] = rw.y;
    vertices[i * 6 + 5] = rw.z + z;
  }

  // Build triangle indices for the strip
  const indices = [];
  for (let i = 0; i < n - 1; i++) {
    const li = i * 2;
    const ri = i * 2 + 1;
    const nextLi = (i + 1) * 2;
    const nextRi = (i + 1) * 2 + 1;
    // Two triangles per quad
    indices.push(li, ri, nextLi);
    indices.push(ri, nextRi, nextLi);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);

  const material = new THREE.MeshBasicMaterial({
    color: 0xFFEA00,
    transparent: true,
    opacity: 0.30,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  envelopeMesh = new THREE.Mesh(geometry, material);
  addToScene(envelopeMesh);
}

export function clearEnvelope() {
  if (envelopeMesh) {
    removeFromScene(envelopeMesh);
    envelopeMesh.geometry.dispose();
    envelopeMesh.material.dispose();
    envelopeMesh = null;
  }
}

export function clearAll() {
  clearTrajectories();
  clearScatter();
  clearEnvelope();
}
