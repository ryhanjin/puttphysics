import * as THREE from 'three';
import { feetToMeters } from '../utils/units.js';

const GREEN_WIDTH = 15; // ft
const GREEN_LENGTH = 25; // ft

let greenMesh;
let greenGroup;

export function createGreen() {
  greenGroup = new THREE.Group();

  // Green surface
  const geometry = new THREE.PlaneGeometry(
    feetToMeters(GREEN_WIDTH),
    feetToMeters(GREEN_LENGTH),
    20,
    30
  );
  const material = new THREE.MeshStandardMaterial({
    color: 0x2d8c3c,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  greenMesh = new THREE.Mesh(geometry, material);
  greenMesh.receiveShadow = true;
  greenGroup.add(greenMesh);

  // Grid lines for visual slope reference
  const gridHelper = new THREE.GridHelper(
    feetToMeters(Math.max(GREEN_WIDTH, GREEN_LENGTH)),
    20,
    0x1a6b2a,
    0x1a6b2a
  );
  gridHelper.rotation.x = Math.PI / 2;
  gridHelper.material.opacity = 0.3;
  gridHelper.material.transparent = true;
  greenGroup.add(gridHelper);

  // Fringe / border
  const borderGeo = new THREE.PlaneGeometry(
    feetToMeters(GREEN_WIDTH + 2),
    feetToMeters(GREEN_LENGTH + 2)
  );
  const borderMat = new THREE.MeshStandardMaterial({
    color: 0x3da84e,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });
  const border = new THREE.Mesh(borderGeo, borderMat);
  border.position.z = -0.001; // slightly behind green
  greenGroup.add(border);

  return greenGroup;
}

/**
 * Update the green tilt to visually represent slope.
 * @param {number} forwardSlope - decimal (positive = uphill)
 * @param {number} lateralSlope - decimal (positive = tilts right)
 */
export function updateGreenSlope(forwardSlope, lateralSlope) {
  if (!greenGroup) return;
  // Rotate the entire group to show slope
  // Forward slope: rotate around X axis (positive tilts back = uphill)
  greenGroup.rotation.x = -Math.atan(forwardSlope);
  // Lateral slope: rotate around Y axis
  greenGroup.rotation.y = Math.atan(lateralSlope);
}

/**
 * Convert 2D physics coordinates (feet) to 3D world position on the tilted green.
 * Physics origin is ball start. Y axis points toward hole.
 */
export function physicsToWorld(px, py) {
  const vec = new THREE.Vector3(
    feetToMeters(px),
    feetToMeters(py),
    0
  );
  // Apply the same rotation as the green group
  vec.applyEuler(greenGroup.rotation);
  return vec;
}

export function getGreenDimensions() {
  return { width: GREEN_WIDTH, length: GREEN_LENGTH };
}
