import * as THREE from 'three';
import { initScene, setDynamicCamera, setCameraUpForClock, getCamera, getRenderer } from './renderer/scene.js';
import { createGreen, updateGreenSlope, getGreenDimensions, createClockOverlay, updateSlopeLabels } from './renderer/green.js';
import { createBall, setBallPosition, animateBall } from './renderer/ball.js';
import { createHole, createFlagStick, updateHolePosition } from './renderer/hole.js';
import {
  drawTrajectory,
  drawScatter,
  drawSpreadEnvelope,
  clearAll,
  updateAimLine,
} from './renderer/trajectory.js';
import { drawHeatmap, clearHeatmap } from './renderer/heatmap.js';
import { simulate } from './physics/simulation.js';
import { decomposeSlope } from './physics/slope.js';
import { buildControls } from './ui/controls.js';
import { updateStats, clearStats } from './ui/statsPanel.js';
import { addToScene, removeFromScene } from './renderer/scene.js';
import { physicsToWorld } from './renderer/green.js';
import { feetToMeters, metersToFeet } from './utils/units.js';

// Init 3D scene
const viewport = document.getElementById('viewport');
const { scene, camera, renderer } = initScene(viewport);

// Create green
const greenGroup = createGreen();
addToScene(greenGroup);
const clockOverlay = createClockOverlay();
addToScene(clockOverlay);

// Hole is always at center of green. Ball moves based on distance.
let holePos = { x: 0, y: 0 };
let ballStart = { x: 0, y: -10 }; // will be updated by distance

// Create hole and flag at center
const holeMesh = createHole(holePos.x, holePos.y);
addToScene(holeMesh);
let flagStick = createFlagStick(holePos.x, holePos.y);
addToScene(flagStick);

// Create ball
const ballMesh = createBall();
addToScene(ballMesh);

// Aim endpoint handle (visible dot at end of aim line)
let aimHandleMesh = null;
function createAimHandle() {
  const geo = new THREE.CircleGeometry(feetToMeters(0.25), 16);
  const mat = new THREE.MeshBasicMaterial({ color: 0xFF4081, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  addToScene(mesh);
  return mesh;
}
aimHandleMesh = createAimHandle();

// Build controls
const controlsPanel = document.getElementById('controls');
const controls = buildControls(controlsPanel);

// Compute aim target from current params — line length = intended distance from speed
function getAimTarget(params) {
  const angleRad = (params.angle * Math.PI) / 180;
  // Intended flat-green distance from current ball speed
  const intendedDist = params.intendedDistance;
  return {
    x: ballStart.x + intendedDist * Math.sin(angleRad),
    y: ballStart.y + intendedDist * Math.cos(angleRad),
  };
}

// Update everything that should respond to param changes
function onParamsChanged() {
  const params = controls.getParams();

  // Hole stays at center (0,0). Ball moves back based on distance.
  ballStart = { x: 0, y: -params.distance };

  // Move ball
  setBallPosition(ballStart.x, ballStart.y);

  // Update slope visual — includes Z rotation based on clock position
  const { forward, lateral } = decomposeSlope(params.slopePercent, params.clockPosition);
  updateGreenSlope(forward, lateral, params.clockPosition);
  updateSlopeLabels(forward, lateral);

  // Update aim line — length = intended distance
  const aimTarget = getAimTarget(params);
  updateAimLine(ballStart, aimTarget);

  // Position the aim handle at the end of the aim line
  const handlePos = physicsToWorld(aimTarget.x, aimTarget.y);
  handlePos.z += 0.006;
  aimHandleMesh.position.copy(handlePos);

  // Rotate camera.up so ball→hole is always a vertical line on screen
  setCameraUpForClock(params.clockPosition);

  // Camera: pass visual (rotated) ball and hole positions
  const rot = -((params.clockPosition - 6) * 30) * Math.PI / 180;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const visBallX = ballStart.x * cosR - ballStart.y * sinR;
  const visBallY = ballStart.x * sinR + ballStart.y * cosR;
  const visHoleX = holePos.x * cosR - holePos.y * sinR;
  const visHoleY = holePos.x * sinR + holePos.y * cosR;
  setDynamicCamera({ x: visBallX, y: visBallY }, { x: visHoleX, y: visHoleY });
}

controls.onParamChange(onParamsChanged);

// --- Drag-to-aim on intended line ---
// Uses pointer events for mouse + touch support
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let isDragging = false;

function pointerToPhysics(clientX, clientY) {
  const rect = viewport.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, getCamera());
  const intersects = raycaster.intersectObject(greenGroup, true);
  if (intersects.length === 0) return null;

  // Convert world → physics coords by undoing green rotation
  const invPoint = intersects[0].point.clone();
  const euler = greenGroup.rotation.clone();
  invPoint.applyEuler(new THREE.Euler(-euler.x, -euler.y, -euler.z, euler.order));

  return {
    x: metersToFeet(invPoint.x),
    y: metersToFeet(invPoint.y),
  };
}

function isNearHandle(clientX, clientY) {
  // Check if pointer is near the aim handle (within ~40px on screen)
  const rect = viewport.getBoundingClientRect();
  const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

  // Project handle position to screen
  const handleScreen = aimHandleMesh.position.clone().project(getCamera());
  const dx = (ndcX - handleScreen.x) * rect.width / 2;
  const dy = (ndcY - handleScreen.y) * rect.height / 2;
  return Math.sqrt(dx * dx + dy * dy) < 40;
}

function applyDrag(clientX, clientY) {
  const physics = pointerToPhysics(clientX, clientY);
  if (!physics) return;

  const dx = physics.x - ballStart.x;
  const dy = physics.y - ballStart.y;
  const dragDist = Math.sqrt(dx * dx + dy * dy);
  const angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;

  if (dragDist < 0.5) return; // ignore tiny drags

  controls.setAngle(angleDeg);
  controls.setIntendedSpeed(dragDist);
  onParamsChanged();
}

viewport.addEventListener('pointerdown', (e) => {
  if (isNearHandle(e.clientX, e.clientY)) {
    isDragging = true;
    viewport.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
});

viewport.addEventListener('pointermove', (e) => {
  // Change cursor when near handle
  if (!isDragging && isNearHandle(e.clientX, e.clientY)) {
    viewport.style.cursor = 'grab';
  } else if (!isDragging) {
    viewport.style.cursor = 'default';
  }

  if (!isDragging) return;
  viewport.style.cursor = 'grabbing';
  applyDrag(e.clientX, e.clientY);
});

viewport.addEventListener('pointerup', (e) => {
  if (isDragging) {
    isDragging = false;
    viewport.releasePointerCapture(e.pointerId);
    viewport.style.cursor = 'default';
  }
});

// Web Worker for Monte Carlo
let mcWorker = null;

function getMCWorker() {
  if (!mcWorker) {
    mcWorker = new Worker(
      new URL('./workers/monteCarloWorker.js', import.meta.url),
      { type: 'module' }
    );
  }
  return mcWorker;
}

// Putt handler
controls.onPutt(async () => {
  const params = controls.getParams();

  // Positions already set by onParamsChanged
  setBallPosition(ballStart.x, ballStart.y);

  if (params.mode === 'single') {
    clearAll();
    clearHeatmap();
    clearStats();

    const result = simulate({
      speed: params.speed,
      angle: params.angle,
      slopePercent: params.slopePercent,
      clockPosition: params.clockPosition,
      stimpmeter: params.stimpmeter,
      ballStart,
      holePos,
    });

    // Draw actual trajectory
    drawTrajectory(result.trajectory, 0xFFEA00, false);

    // Draw ghost trajectory if holed
    if (result.ghostTrajectory && result.ghostTrajectory.length > 1) {
      drawTrajectory(result.ghostTrajectory, 0xFFEA00, true);
    }

    // Animate ball
    await animateBall(result.trajectory, 1.5);

    if (result.holed) {
      showToast('홀인!', 'success');
    } else {
      const dx = result.finalPos.x - holePos.x;
      const dy = result.finalPos.y - holePos.y;
      const distYards = (Math.sqrt(dx * dx + dy * dy) / 3).toFixed(2);
      showToast(`${distYards} 야드 빗나감`, 'miss');
    }
  } else {
    // Monte Carlo mode
    clearAll();
    clearHeatmap();

    const worker = getMCWorker();
    worker.onmessage = (e) => {
      const { results, envelope } = e.data;
      if (envelope) drawSpreadEnvelope(envelope);
      drawScatter(results);

      const missedResults = results.filter((r) => !r.holed);
      if (missedResults.length > 0) {
        drawHeatmap(missedResults);
      }

      updateStats(results, holePos);
    };

    worker.postMessage({
      speed: params.speed,
      angle: params.angle,
      speedStdDev: params.speedStdDev,
      angleStdDev: params.angleStdDev,
      slopePercent: params.slopePercent,
      clockPosition: params.clockPosition,
      stimpmeter: params.stimpmeter,
      ballStart,
      holePos,
      count: params.mcCount,
    });
  }
});

// Clear handler
controls.onClear(() => {
  clearAll();
  clearHeatmap();
  clearStats();
  setBallPosition(ballStart.x, ballStart.y);
});

// Toast notification
function showToast(message, type) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 2000);
}

// Initialize with default params
onParamsChanged();
