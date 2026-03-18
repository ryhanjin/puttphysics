import * as THREE from 'three';
import { HOLE_DIAMETER } from '../physics/constants.js';
import { feetToMeters } from '../utils/units.js';
import { physicsToWorld } from './green.js';

let holeMesh;

export function createHole(holeX, holeY) {
  const radius = feetToMeters(HOLE_DIAMETER / 2);

  // Dark circle for the hole
  const geometry = new THREE.CircleGeometry(radius, 32);
  const material = new THREE.MeshBasicMaterial({
    color: 0x1a1a1a,
    side: THREE.DoubleSide,
  });
  holeMesh = new THREE.Mesh(geometry, material);

  updateHolePosition(holeX, holeY);

  return holeMesh;
}

export function updateHolePosition(holeX, holeY) {
  if (!holeMesh) return;
  const pos = physicsToWorld(holeX, holeY);
  holeMesh.position.copy(pos);
  holeMesh.position.z += 0.001; // slightly above green to avoid z-fighting
}

// Flag stick
export function createFlagStick(holeX, holeY) {
  const group = new THREE.Group();

  // Stick
  const stickGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.5, 8);
  const stickMat = new THREE.MeshStandardMaterial({ color: 0xF5E6C8 });
  const stick = new THREE.Mesh(stickGeo, stickMat);
  stick.position.y = 0.25;
  group.add(stick);

  // Flag
  const flagGeo = new THREE.PlaneGeometry(0.1, 0.06);
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xE62310,
    side: THREE.DoubleSide,
  });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0.05, 0.47, 0);
  group.add(flag);

  const pos = physicsToWorld(holeX, holeY);
  group.position.copy(pos);
  // Rotate flag stick to stand upright relative to the green
  group.rotation.x = Math.PI / 2;

  return group;
}
