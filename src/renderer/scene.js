import * as THREE from 'three';
import { feetToMeters, metersToFeet } from '../utils/units.js';

let scene, camera, renderer;
let animationCallbacks = [];

// Camera preset state
let targetCamPos = new THREE.Vector3(0, -3, feetToMeters(10));
let targetCamLookAt = new THREE.Vector3(0, feetToMeters(5), 0);
let currentLookAt = new THREE.Vector3(0, feetToMeters(5), 0);

// Store last dynamic camera call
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

  // Preset selector UI
  createPresetUI();

  // Handle resize
  window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });

  // Render loop
  function animate() {
    requestAnimationFrame(animate);

    // Smooth camera transition
    camera.position.lerp(targetCamPos, 0.08);
    currentLookAt.lerp(targetCamLookAt, 0.08);
    camera.lookAt(currentLookAt);

    for (const cb of animationCallbacks) cb();
    renderer.render(scene, camera);
  }
  animate();

  return { scene, camera, renderer };
}

/**
 * Camera presets — 6 variations for A/B testing.
 * Each preset defines: heightFn(span), backFn(span), lookAtBias (0=ball, 1=hole)
 * All have a minimum height of 3ft. span is in feet.
 */
const CAMERA_PRESETS = {
  A: {
    name: 'A: Steep & Close',
    heightFn: (s) => Math.max(3, s * 0.6 + 4),
    backFn:   (s) => s * 0.5 + 4,
    lookBias: 0.5,
  },
  B: {
    name: 'B: Steep & Far',
    heightFn: (s) => Math.max(3, s * 0.8 + 5),
    backFn:   (s) => s * 0.6 + 6,
    lookBias: 0.5,
  },
  C: {
    name: 'C: Overhead',
    heightFn: (s) => Math.max(3, s * 1.0 + 6),
    backFn:   (s) => s * 0.3 + 3,
    lookBias: 0.5,
  },
  D: {
    name: 'D: Broadcast Low',
    heightFn: (s) => Math.max(3, s * 0.4 + 3),
    backFn:   (s) => s * 0.8 + 8,
    lookBias: 0.6,
  },
  E: {
    name: 'E: FOV-Dynamic',
    heightFn: null, // uses FOV math
    backFn:   null,
    lookBias: 0.5,
  },
  F: {
    name: 'F: High & Tight',
    heightFn: (s) => Math.max(3, s * 0.9 + 7),
    backFn:   (s) => s * 0.4 + 5,
    lookBias: 0.4,
  },
};

let activePreset = 'B';
let presetBtns = {};

function createPresetUI() {
  const bar = document.createElement('div');
  bar.style.cssText = `
    position: fixed; bottom: 40px; right: 10px; z-index: 9999;
    display: flex; flex-direction: column; gap: 4px;
  `;
  for (const key of Object.keys(CAMERA_PRESETS)) {
    const btn = document.createElement('button');
    btn.textContent = CAMERA_PRESETS[key].name;
    btn.style.cssText = `
      background: #1a2a3a; color: #4ecdc4; border: 1px solid #4ecdc4;
      font-family: monospace; font-size: 11px; padding: 4px 8px;
      border-radius: 3px; cursor: pointer; text-align: left;
    `;
    btn.addEventListener('click', () => {
      activePreset = key;
      updatePresetBtnStyles();
      if (lastBallPos && lastHolePos) setDynamicCamera(lastBallPos, lastHolePos);
    });
    bar.appendChild(btn);
    presetBtns[key] = btn;
  }
  document.body.appendChild(bar);
  updatePresetBtnStyles();
}

function updatePresetBtnStyles() {
  for (const [key, btn] of Object.entries(presetBtns)) {
    if (key === activePreset) {
      btn.style.background = '#4ecdc4';
      btn.style.color = '#0a1628';
    } else {
      btn.style.background = '#1a2a3a';
      btn.style.color = '#4ecdc4';
    }
  }
}

/**
 * Dynamic camera — positions behind ball looking toward hole.
 * Uses the active preset to compute height and back offset.
 * Minimum height: 3ft always enforced.
 */
export function setDynamicCamera(ballPos, holePos) {
  lastBallPos = ballPos;
  lastHolePos = holePos;

  const dx = holePos.x - ballPos.x;
  const dy = holePos.y - ballPos.y;
  const spanFt = Math.sqrt(dx * dx + dy * dy);

  const preset = CAMERA_PRESETS[activePreset];
  let heightFt, backFt;

  if (preset.heightFn) {
    // Simple formula presets
    heightFt = preset.heightFn(spanFt);
    backFt = preset.backFn(spanFt);
  } else {
    // FOV-based preset (E)
    const spanM = feetToMeters(spanFt);
    const t = Math.min(spanFt / 30, 1);
    const thetaDeg = 55 - 10 * t;
    const theta = thetaDeg * (Math.PI / 180);

    const vFov = camera.fov * (Math.PI / 180);
    const aspect = Math.max(camera.aspect, 0.5);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const margin = 1.4;

    const apparentV = spanM * Math.cos(theta);
    const apparentH = feetToMeters(Math.abs(dx));
    const distV = (apparentV * margin / 2) / Math.tan(vFov / 2);
    const distH = (apparentH * margin / 2) / Math.tan(hFov / 2);
    const opticalDist = Math.max(distV, distH, feetToMeters(5));

    heightFt = Math.max(3, metersToFeet(opticalDist * Math.sin(theta)));
    backFt = metersToFeet(opticalDist * Math.cos(theta));
  }

  // Enforce minimum height
  heightFt = Math.max(3, heightFt);

  const spanM = feetToMeters(spanFt);
  const dirX = spanM > 0 ? feetToMeters(dx) / spanM : 0;
  const dirY = spanM > 0 ? feetToMeters(dy) / spanM : 1;

  const ballM = { x: feetToMeters(ballPos.x), y: feetToMeters(ballPos.y) };
  const camX = ballM.x - dirX * feetToMeters(backFt);
  const camY = ballM.y - dirY * feetToMeters(backFt);

  // LookAt biased between ball and hole (0=ball, 1=hole)
  const bias = preset.lookBias;
  const lookX = feetToMeters(ballPos.x + dx * bias);
  const lookY = feetToMeters(ballPos.y + dy * bias);

  targetCamPos.set(camX, camY, feetToMeters(heightFt));
  targetCamLookAt.set(lookX, lookY, 0);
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
