import * as THREE from 'three';
import { feetToMeters } from '../utils/units.js';
import { getGreenDimensions } from './green.js';
import { addToScene, removeFromScene } from './scene.js';

const CANVAS_SIZE = 512;
let heatmapMesh = null;

/**
 * Generate and display a heatmap overlay from Monte Carlo results.
 * @param {Array<{x: number, y: number}>} results - final positions in physics coords (ft)
 */
export function drawHeatmap(results) {
  clearHeatmap();

  const { width, length } = getGreenDimensions();
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;
  const ctx = canvas.getContext('2d');

  // Clear to transparent
  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

  // Draw soft radial blobs for each result point
  const blobRadius = 15; // pixels
  for (const r of results) {
    // Map physics coords to canvas coords
    // x: [-width/2, width/2] -> [0, CANVAS_SIZE]
    // y: [0, length] -> [CANVAS_SIZE, 0] (flip y)
    const cx = ((r.x + width / 2) / width) * CANVAS_SIZE;
    const cy = (1 - r.y / length) * CANVAS_SIZE;

    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, blobRadius);
    gradient.addColorStop(0, 'rgba(252, 207, 0, 0.15)');
    gradient.addColorStop(1, 'rgba(252, 207, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(cx - blobRadius, cy - blobRadius, blobRadius * 2, blobRadius * 2);
  }

  // Apply color ramp: read pixel data, remap intensity to blue->green->yellow->red
  const imageData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha > 0) {
      // Normalize intensity
      const intensity = Math.min(alpha / 100, 1);
      const [r, g, b] = heatColor(intensity);
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = Math.min(alpha * 2, 180);
    }
  }
  ctx.putImageData(imageData, 0, 0);

  // Create Three.js texture and mesh
  const texture = new THREE.CanvasTexture(canvas);
  const geometry = new THREE.PlaneGeometry(
    feetToMeters(width),
    feetToMeters(length)
  );
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  heatmapMesh = new THREE.Mesh(geometry, material);
  heatmapMesh.position.z = 0.002; // above green, below trajectories
  addToScene(heatmapMesh);
}

function heatColor(t) {
  // Mario power meter: Pipe Green -> Coin Gold -> Fire Orange -> Mario Red
  if (t < 0.33) {
    const s = t / 0.33;
    // #2CB01A (44,176,26) -> #FCCF00 (252,207,0)
    return [
      Math.round(44 + (252 - 44) * s),
      Math.round(176 + (207 - 176) * s),
      Math.round(26 + (0 - 26) * s),
    ];
  } else if (t < 0.66) {
    const s = (t - 0.33) / 0.33;
    // #FCCF00 (252,207,0) -> #FF6B1A (255,107,26)
    return [
      Math.round(252 + (255 - 252) * s),
      Math.round(207 + (107 - 207) * s),
      Math.round(0 + (26 - 0) * s),
    ];
  } else {
    const s = (t - 0.66) / 0.34;
    // #FF6B1A (255,107,26) -> #E62310 (230,35,16)
    return [
      Math.round(255 + (230 - 255) * s),
      Math.round(107 + (35 - 107) * s),
      Math.round(26 + (16 - 26) * s),
    ];
  }
}

export function clearHeatmap() {
  if (heatmapMesh) {
    removeFromScene(heatmapMesh);
    heatmapMesh.geometry.dispose();
    heatmapMesh.material.map.dispose();
    heatmapMesh.material.dispose();
    heatmapMesh = null;
  }
}
