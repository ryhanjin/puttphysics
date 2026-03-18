import { initScene } from './renderer/scene.js';
import { createGreen, updateGreenSlope, getGreenDimensions } from './renderer/green.js';
import { createBall, setBallPosition, animateBall } from './renderer/ball.js';
import { createHole, createFlagStick, updateHolePosition } from './renderer/hole.js';
import {
  drawTrajectory,
  drawScatter,
  clearAll,
} from './renderer/trajectory.js';
import { drawHeatmap, clearHeatmap } from './renderer/heatmap.js';
import { simulate } from './physics/simulation.js';
import { decomposeSlope } from './physics/slope.js';
import { buildControls } from './ui/controls.js';
import { updateStats, clearStats } from './ui/statsPanel.js';
import { addToScene } from './renderer/scene.js';

// Init 3D scene
const viewport = document.getElementById('viewport');
initScene(viewport);

// Create green
const greenGroup = createGreen();
addToScene(greenGroup);

// Default positions
const ballStart = { x: 0, y: 0 };
let holePos = { x: 0, y: 10 };

// Create hole and flag
const holeMesh = createHole(holePos.x, holePos.y);
addToScene(holeMesh);
const flagStick = createFlagStick(holePos.x, holePos.y);
addToScene(flagStick);

// Create ball
const ballMesh = createBall();
addToScene(ballMesh);

// Build controls
const controlsPanel = document.getElementById('controls');
const controls = buildControls(controlsPanel);

// Update slope visual whenever params might change
function updateSlopeVisual(params) {
  const { forward, lateral } = decomposeSlope(params.slopePercent, params.clockPosition);
  updateGreenSlope(forward, lateral);
}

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

  // Update hole position based on distance
  holePos = { x: 0, y: params.distance };
  updateHolePosition(holePos.x, holePos.y);
  // Update flag stick position too
  flagStick.position.copy(holeMesh.position);

  // Update slope visual
  updateSlopeVisual(params);

  // Reset ball to start
  setBallPosition(ballStart.x, ballStart.y);

  if (params.mode === 'single') {
    // Single putt mode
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
    drawTrajectory(result.trajectory, 0xffff00, false);

    // Draw ghost trajectory if holed
    if (result.ghostTrajectory && result.ghostTrajectory.length > 1) {
      drawTrajectory(result.ghostTrajectory, 0xffff00, true);
    }

    // Animate ball
    await animateBall(result.trajectory, 1.5);

    // Show result
    if (result.holed) {
      showToast('Holed!', 'success');
    } else {
      const dx = result.finalPos.x - holePos.x;
      const dy = result.finalPos.y - holePos.y;
      const dist = Math.sqrt(dx * dx + dy * dy).toFixed(2);
      showToast(`Missed by ${dist} ft`, 'miss');
    }
  } else {
    // Monte Carlo mode
    clearAll();
    clearHeatmap();

    const worker = getMCWorker();
    worker.onmessage = (e) => {
      const { results } = e.data;

      // Draw scatter
      drawScatter(results);

      // Draw heatmap
      const missedResults = results.filter((r) => !r.holed);
      if (missedResults.length > 0) {
        drawHeatmap(missedResults);
      }

      // Update stats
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

// Initialize slope visual with default params
updateSlopeVisual(controls.getParams());
