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
    gradient.addColorStop(0, 'rgba(255, 255, 0, 0.15)');
    gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');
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
  // Blue -> Cyan -> Green -> Yellow -> Red
  if (t < 0.25) {
    const s = t / 0.25;
    return [0, Math.round(s * 255), 255];
  } else if (t < 0.5) {
    const s = (t - 0.25) / 0.25;
    return [0, 255, Math.round((1 - s) * 255)];
  } else if (t < 0.75) {
    const s = (t - 0.5) / 0.25;
    return [Math.round(s * 255), 255, 0];
  } else {
    const s = (t - 0.75) / 0.25;
    return [255, Math.round((1 - s) * 255), 0];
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
