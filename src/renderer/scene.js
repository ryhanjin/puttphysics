import * as THREE from 'three';
import { feetToMeters, metersToFeet } from '../utils/units.js';

let scene, camera, renderer;
let animationCallbacks = [];

// Camera preset state
let targetCamPos = new THREE.Vector3(0, -3, feetToMeters(10));
let targetCamLookAt = new THREE.Vector3(0, feetToMeters(5), 0);
let currentLookAt = new THREE.Vector3(0, feetToMeters(5), 0);
let targetCamUp = new THREE.Vector3(0, 1, 0);
let currentCamUp = new THREE.Vector3(0, 1, 0);

// Store last dynamic camera call
let lastBallPos = null;
let lastHolePos = null;

export function initScene(container) {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1565C0);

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
    currentCamUp.lerp(targetCamUp, 0.08).normalize();
    camera.up.copy(currentCamUp);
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
  G: {
    name: 'Tight',
    heightFn: (s) => Math.max(3, s * 0.5 + 3),
    backFn:   (s) => s * 0.45 + 3,
    lookBias: 0.45,
    useVisualPos: true,
  },
  H: {
    name: 'Mid',
    heightFn: (s) => Math.max(3, s * 0.65 + 4),
    backFn:   (s) => s * 0.55 + 5,
    lookBias: 0.5,
    useVisualPos: true,
  },
  I: {
    name: 'Wide',
    heightFn: (s) => Math.max(3, s * 0.85 + 6),
    backFn:   (s) => s * 0.7 + 7,
    lookBias: 0.55,
    useVisualPos: true,
  },
};

let activePreset = 'H';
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
      background: #F8F8F8; color: #7A7A7A; border: 2px solid #E0E0E0;
      font-family: 'Jua', 'Fredoka', sans-serif; font-size: 11px; padding: 6px 10px;
      border-radius: 10px; cursor: pointer; text-align: left;
      box-shadow: 0 2px 4px rgba(0,0,0,0.06);
      transition: all 0.15s ease;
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
      btn.style.background = '#44AF35';
      btn.style.color = '#FFF';
      btn.style.borderColor = '#44AF35';
      btn.style.boxShadow = '0 2px 6px rgba(68,175,53,0.3)';
    } else {
      btn.style.background = '#F8F8F8';
      btn.style.color = '#7A7A7A';
      btn.style.borderColor = '#E0E0E0';
      btn.style.boxShadow = '0 2px 4px rgba(0,0,0,0.06)';
    }
  }
}

/**
 * Dynamic camera — positions behind visual ball looking toward visual hole.
 * Caller passes rotated (visual) positions so ball→hole direction is correct.
 * Camera.up is rotated separately via setCameraUpForClock.
 */
export function setDynamicCamera(ballPos, holePos) {
  lastBallPos = ballPos;
  lastHolePos = holePos;

  const dx = holePos.x - ballPos.x;
  const dy = holePos.y - ballPos.y;
  const spanFt = Math.sqrt(dx * dx + dy * dy);

  const preset = CAMERA_PRESETS[activePreset];
  const heightFt = Math.max(3, preset.heightFn(spanFt));
  const backFt = preset.backFn(spanFt);

  const spanM = feetToMeters(spanFt);
  const dirX = spanM > 0 ? feetToMeters(dx) / spanM : 0;
  const dirY = spanM > 0 ? feetToMeters(dy) / spanM : 1;

  const ballM = { x: feetToMeters(ballPos.x), y: feetToMeters(ballPos.y) };
  const camX = ballM.x - dirX * feetToMeters(backFt);
  const camY = ballM.y - dirY * feetToMeters(backFt);

  const bias = preset.lookBias;
  const lookX = feetToMeters(ballPos.x + dx * bias);
  const lookY = feetToMeters(ballPos.y + dy * bias);

  targetCamPos.set(camX, camY, feetToMeters(heightFt));
  targetCamLookAt.set(lookX, lookY, 0);
}

/**
 * Rotate camera.up so ball→hole always appears as a vertical line on screen.
 * Default up is (0,1,0). Rotating by green's Z rotation angle:
 *   up = (-sin(rot), cos(rot), 0)
 */
export function setCameraUpForClock(clockPosition) {
  const rot = -((clockPosition - 6) * 30) * Math.PI / 180;
  targetCamUp.set(-Math.sin(rot), Math.cos(rot), 0);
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
