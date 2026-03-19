import * as THREE from 'three';
import { feetToMeters } from '../utils/units.js';

const GREEN_WIDTH = 40; // ft
const GREEN_LENGTH = 40; // ft

let greenMesh;
let greenGroup;
let clockLabels = [];  // clock hour sprites around the green
let highLabel = null;
let lowLabel = null;
let clockOverlayGroup = null; // fixed overlay (doesn't rotate with green)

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
    color: 0x2E7D32,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  greenMesh = new THREE.Mesh(geometry, material);
  greenMesh.receiveShadow = true;
  greenGroup.add(greenMesh);

  // Yellow 3-ft grid overlay
  const gridGroup = new THREE.Group();
  const gridMat = new THREE.LineBasicMaterial({
    color: 0x69F0AE,
    transparent: true,
    opacity: 0.25,
  });

  const gridSpacing = 3; // feet
  // Vertical lines (along length)
  for (let x = -Math.floor(GREEN_WIDTH / 2); x <= Math.floor(GREEN_WIDTH / 2); x += gridSpacing) {
    const points = [
      new THREE.Vector3(feetToMeters(x), -feetToMeters(GREEN_LENGTH / 2), 0.002),
      new THREE.Vector3(feetToMeters(x), feetToMeters(GREEN_LENGTH / 2), 0.002),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    gridGroup.add(new THREE.Line(geo, gridMat));
  }
  // Horizontal lines (along width)
  for (let y = -Math.floor(GREEN_LENGTH / 2); y <= Math.floor(GREEN_LENGTH / 2); y += gridSpacing) {
    const points = [
      new THREE.Vector3(-feetToMeters(GREEN_WIDTH / 2), feetToMeters(y), 0.002),
      new THREE.Vector3(feetToMeters(GREEN_WIDTH / 2), feetToMeters(y), 0.002),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    gridGroup.add(new THREE.Line(geo, gridMat));
  }
  greenGroup.add(gridGroup);

  // Fringe / border
  const borderGeo = new THREE.PlaneGeometry(
    feetToMeters(GREEN_WIDTH + 2),
    feetToMeters(GREEN_LENGTH + 2)
  );
  const borderMat = new THREE.MeshStandardMaterial({
    color: 0x33691E,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });
  const border = new THREE.Mesh(borderGeo, borderMat);
  border.position.z = -0.001; // slightly behind green
  greenGroup.add(border);

  return greenGroup;
}

/**
 * Update the green visual for slope and clock position.
 * Z rotation places ball at the clock direction.
 * X rotation tilts the green to visually show the slope.
 * After Z rotation, uphill is always local +Y, so tilting around X
 * raises the +Y (uphill) edge and lowers the -Y (downhill/ball) edge.
 */
export function updateGreenSlope(forwardSlope, lateralSlope, clockPosition) {
  if (!greenGroup) return;
  // Rotate around Z so ball (at -Y in physics) appears at clock position
  const rotZ = -((clockPosition - 6) * 30) * Math.PI / 180;

  // Tilt around X to show slope — atan of total slope magnitude
  const slopeMag = Math.sqrt(forwardSlope * forwardSlope + lateralSlope * lateralSlope);
  const tiltX = Math.atan(slopeMag); // positive: raises -Y edge (ball side down, uphill up)

  greenGroup.rotation.set(tiltX, 0, rotZ);

  // Update gradient colors on the green mesh
  updateSlopeGradient(forwardSlope, lateralSlope);
}

/**
 * Update vertex colors on the green mesh to show a gradient from
 * low (dark green) to high (lighter green/yellow tint).
 * The uphill direction vector is (lateralSlope, forwardSlope) in the XY plane.
 */
function updateSlopeGradient(forwardSlope, lateralSlope) {
  if (!greenMesh) return;
  const geo = greenMesh.geometry;
  const pos = geo.attributes.position;
  const count = pos.count;

  // Enable vertex colors on material
  greenMesh.material.vertexColors = true;
  greenMesh.material.needsUpdate = true;

  // Create or reuse color attribute
  let colors = geo.attributes.color;
  if (!colors || colors.count !== count) {
    colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geo.setAttribute('color', colors);
  }

  const slopeMag = Math.sqrt(forwardSlope * forwardSlope + lateralSlope * lateralSlope);

  if (slopeMag < 0.0001) {
    // No slope — uniform green
    for (let i = 0; i < count; i++) {
      colors.setXYZ(i, 0.180, 0.490, 0.196); // #2E7D32
    }
    colors.needsUpdate = true;
    return;
  }

  // Uphill direction in local XY
  // Physics: axGravity = +G*lateral (positive lateral → downhill +X), so uphill X = -lateral
  // Physics: ayGravity = -G*forward (positive forward → deceleration), so uphill Y = +forward
  const uphillX = -lateralSlope / slopeMag;
  const uphillY = forwardSlope / slopeMag;

  const halfW = feetToMeters(GREEN_WIDTH / 2);
  const halfL = feetToMeters(GREEN_LENGTH / 2);
  const maxDist = Math.sqrt(halfW * halfW + halfL * halfL);

  // Low color (darker green/blue tint) to High color (lighter green/yellow tint)
  // Slope gradient: #1B5E20 (dark/downhill) to #43A047 (light/uphill)
  const lowR = 0.106, lowG = 0.369, lowB = 0.125;
  const highR = 0.263, highG = 0.627, highB = 0.278;

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);

    // Project vertex onto uphill direction → normalized -1..1
    const dot = (x * uphillX + y * uphillY) / maxDist;
    // Map to 0..1 (low to high)
    const t = dot * 0.5 + 0.5;

    colors.setXYZ(
      i,
      lowR + (highR - lowR) * t,
      lowG + (highG - lowG) * t,
      lowB + (highB - lowB) * t,
    );
  }
  colors.needsUpdate = true;
}

/**
 * Create a text sprite for clock labels and HIGH/LOW markers.
 */
function makeTextSprite(text, fontSize, color) {
  const canvas = document.createElement('canvas');
  const size = 128;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.font = `bold ${fontSize}px 'Jua', 'Fredoka', Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, size / 2, size / 2);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(feetToMeters(2), feetToMeters(2), 1);
  return sprite;
}

/**
 * Create the clock overlay — 12 hour numbers around the green edge,
 * plus HIGH and LOW labels that move with the slope direction.
 * Clock labels go in a fixed overlay group (don't rotate).
 * HIGH/LOW go in greenGroup (rotate with gradient).
 * Returns the fixed overlay group — caller must add to scene.
 */
export function createClockOverlay() {
  clockOverlayGroup = new THREE.Group();

  const radius = feetToMeters(GREEN_WIDTH / 2 - 1.5);

  // 12 clock hours — fixed in world space so user sees compass directions
  for (let h = 1; h <= 12; h++) {
    // Clock: 12 = top (+Y), 3 = right (+X), 6 = bottom (-Y), 9 = left (-X)
    const angleDeg = (h - 12) * 30;
    const angleRad = (angleDeg * Math.PI) / 180;
    const x = radius * Math.sin(angleRad);
    const y = radius * Math.cos(angleRad);

    const sprite = makeTextSprite(String(h), 36, 'rgba(255,255,255,0.55)');
    sprite.position.set(x, y, 0.01);
    clockOverlayGroup.add(sprite);
    clockLabels.push(sprite);
  }

  // HIGH / LOW labels — in greenGroup so they rotate with gradient
  highLabel = makeTextSprite('HIGH', 40, '#FFEA00');
  highLabel.scale.set(feetToMeters(3.5), feetToMeters(3.5), 1);
  highLabel.position.set(0, 0, 0.01);
  greenGroup.add(highLabel);

  lowLabel = makeTextSprite('LOW', 40, '#40C4FF');
  lowLabel.scale.set(feetToMeters(3.5), feetToMeters(3.5), 1);
  lowLabel.position.set(0, 0, 0.01);
  greenGroup.add(lowLabel);

  return clockOverlayGroup;
}

/**
 * Update HIGH/LOW label positions based on current slope direction.
 * @param {number} forwardSlope - decimal
 * @param {number} lateralSlope - decimal
 */
export function updateSlopeLabels(forwardSlope, lateralSlope) {
  if (!highLabel || !lowLabel) return;

  const slopeMag = Math.sqrt(forwardSlope * forwardSlope + lateralSlope * lateralSlope);

  if (slopeMag < 0.0001) {
    highLabel.visible = false;
    lowLabel.visible = false;
    return;
  }

  highLabel.visible = true;
  lowLabel.visible = true;

  // Uphill direction (same sign convention as gradient)
  const uphillX = -lateralSlope / slopeMag;
  const uphillY = forwardSlope / slopeMag;

  const dist = feetToMeters(GREEN_WIDTH / 2 - 4);
  highLabel.position.set(uphillX * dist, uphillY * dist, 0.01);
  lowLabel.position.set(-uphillX * dist, -uphillY * dist, 0.01);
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
