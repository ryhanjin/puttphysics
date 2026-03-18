import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { feetToMeters, metersToFeet } from '../utils/units.js';

let scene, camera, renderer, orbitControls;
let animationCallbacks = [];

// Free camera toggle state
let freeCam = false;

// Camera preset state (used when freeCam is false)
let targetCamPos = new THREE.Vector3(0, -3, feetToMeters(10));
let targetCamLookAt = new THREE.Vector3(0, feetToMeters(5), 0);
let currentLookAt = new THREE.Vector3(0, feetToMeters(5), 0);

// Debug overlay + toggle button
let debugEl = null;
let toggleBtn = null;

// Store last dynamic camera call so we can snap back
let lastBallPos = null;
let lastHolePos = null;

export function initScene(container) {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);

  camera = new THREE.PerspectiveCamera(
    50,
    container.clientWidth / container.clientHeight,
    0.01,
    1000
  );
  camera.position.set(0, -3, feetToMeters(10));
  camera.lookAt(0, feetToMeters(5), 0);
  currentLookAt.set(0, feetToMeters(5), 0);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  // Lighting
  const ambient = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambient);

  const directional = new THREE.DirectionalLight(0xffffff, 0.8);
  directional.position.set(5, 5, 10);
  directional.castShadow = true;
  scene.add(directional);

  // OrbitControls (always created, but disabled by default)
  orbitControls = new OrbitControls(camera, renderer.domElement);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.1;
  orbitControls.target.set(0, 0, 0);
  orbitControls.enabled = false;

  // Debug overlay (hidden by default)
  debugEl = document.createElement('div');
  debugEl.style.cssText = `
    position: fixed; top: 10px; right: 10px; z-index: 9999;
    background: rgba(0,0,0,0.85); color: #0f0; font-family: monospace;
    font-size: 13px; padding: 10px 14px; border-radius: 6px;
    pointer-events: none; white-space: pre; display: none;
  `;
  document.body.appendChild(debugEl);

  // Toggle button
  toggleBtn = document.createElement('button');
  toggleBtn.textContent = 'Free Cam: OFF';
  toggleBtn.style.cssText = `
    position: fixed; bottom: 10px; right: 10px; z-index: 9999;
    background: #1a2a3a; color: #4ecdc4; border: 1px solid #4ecdc4;
    font-family: monospace; font-size: 13px; padding: 6px 12px;
    border-radius: 4px; cursor: pointer;
  `;
  toggleBtn.addEventListener('click', () => {
    freeCam = !freeCam;
    orbitControls.enabled = freeCam;
    toggleBtn.textContent = freeCam ? 'Free Cam: ON' : 'Free Cam: OFF';
    debugEl.style.display = freeCam ? 'block' : 'none';

    if (!freeCam && lastBallPos && lastHolePos) {
      // Snap back to dynamic camera
      setDynamicCamera(lastBallPos, lastHolePos, true);
    }
  });
  document.body.appendChild(toggleBtn);

  // Handle resize
  window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });

  // Render loop
  function animate() {
    requestAnimationFrame(animate);

    if (freeCam) {
      orbitControls.update();
      // Update debug overlay
      const p = camera.position;
      const t = orbitControls.target;
      debugEl.textContent =
        `cam pos:    x=${p.x.toFixed(3)} y=${p.y.toFixed(3)} z=${p.z.toFixed(3)}\n` +
        `cam pos ft: x=${metersToFeet(p.x).toFixed(1)} y=${metersToFeet(p.y).toFixed(1)} z=${metersToFeet(p.z).toFixed(1)}\n` +
        `lookAt:     x=${t.x.toFixed(3)} y=${t.y.toFixed(3)} z=${t.z.toFixed(3)}\n` +
        `lookAt ft:  x=${metersToFeet(t.x).toFixed(1)} y=${metersToFeet(t.y).toFixed(1)} z=${metersToFeet(t.z).toFixed(1)}`;
    } else {
      // Smooth camera transition
      camera.position.lerp(targetCamPos, 0.08);
      currentLookAt.lerp(targetCamLookAt, 0.08);
      camera.lookAt(currentLookAt);
    }

    for (const cb of animationCallbacks) cb();
    renderer.render(scene, camera);
  }
  animate();

  return { scene, camera, renderer };
}

/**
 * Dynamic camera — "TV broadcast" angle from behind the hole looking back at ball.
 * Derived from user-tuned position at 10ft putt:
 *   cam ft: x≈0, y≈18, z≈8.5  with ball at y=-10, hole at y=0
 *   → camera is hole_y + span*0.8 + 10 behind hole
 *   → height is span*0.5 + 3.5
 *   → looks at midpoint between ball and hole
 * X shifts horizontally to track aim angle — no tilt.
 */
export function setDynamicCamera(ballPos, holePos, force = false) {
  lastBallPos = ballPos;
  lastHolePos = holePos;

  if (freeCam && !force) return;

  const midX = (ballPos.x + holePos.x) / 2;
  const midY = (ballPos.y + holePos.y) / 2;

  const dx = holePos.x - ballPos.x;
  const dy = holePos.y - ballPos.y;
  const span = Math.sqrt(dx * dx + dy * dy);

  // Height scales with distance — taller for longer putts
  const heightFt = span * 0.5 + 3.5;
  const z = feetToMeters(heightFt);

  // Camera behind the ball, looking toward the hole
  const camYFt = ballPos.y - (span * 0.8 + 10);
  const camY = feetToMeters(camYFt);

  // X tracks the midpoint horizontally only
  targetCamPos.set(feetToMeters(midX), camY, z);

  // Look at the midpoint between ball and hole
  targetCamLookAt.set(feetToMeters(midX), feetToMeters(midY), 0);
}

export function getScene() { return scene; }
export function getCamera() { return camera; }
export function getRenderer() { return renderer; }

export function addToScene(obj) { scene.add(obj); }
export function removeFromScene(obj) { scene.remove(obj); }

export function onAnimate(callback) { animationCallbacks.push(callback); }
export function offAnimate(callback) {
  animationCallbacks = animationCallbacks.filter((cb) => cb !== callback);
}
