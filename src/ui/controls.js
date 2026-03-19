import { createClockDial } from './clockDial.js';
import { createStatsPanel } from './statsPanel.js';
import { STIMP_EXIT_VELOCITY } from '../physics/constants.js';

/**
 * Build the control panel UI.
 * Returns getParams(), onPutt(), onClear(), setDistance(), setAngle(), onParamChange()
 */
export function buildControls(container) {
  let puttCallback = null;
  let clearCallback = null;
  let paramChangeCallback = null;

  // State
  let distance = 10;
  let speedMode = 'speed'; // 'speed' or 'distance'
  let ballSpeed = 5.5;
  let intendedDistance = 10;
  let aimAngle = 0;
  let stimpmeter = 10;
  let slopePercent = 2;
  let speedErrorPct = 10; // 95% range percent
  let angleErrorIdx = 2; // index into angle error options
  let mode = 'single';
  let mcCount = 200;

  const angleErrorOptions = [
    { label: '0°', sigma: 0 },
    { label: '0.4°', sigma: 0.2 },
    { label: '0.6°', sigma: 0.3 },
    { label: '1.0°', sigma: 0.5 },
  ];

  const speedErrorOptions = [0, 5, 10, 15, 20];

  // Unit conversion helpers (display only — physics stays in feet)
  function feetToYards(ft) {
    return (ft / 3).toFixed(1);
  }
  function feetToMetersStimp(ft) {
    return (ft * 0.3048).toFixed(1);
  }

  function calcFriction() {
    return (STIMP_EXIT_VELOCITY * STIMP_EXIT_VELOCITY) / (2 * stimpmeter);
  }

  function distanceToSpeed(dist) {
    return Math.sqrt(2 * calcFriction() * dist);
  }

  function speedToDistance(spd) {
    return (spd * spd) / (2 * calcFriction());
  }

  container.innerHTML = `
    <div class="panel-title">Putt <span>Physics</span></div>

    <div class="control-section">
      <div class="section-label"><span class="emoji">🏌️</span> 설정</div>

      <div class="control-label">
        홀 거리
        <div class="arrow-row">
          <button class="arrow-btn" id="dist-down">◀</button>
          <span class="arrow-value" id="dist-val">${feetToYards(distance)} 야드</span>
          <button class="arrow-btn" id="dist-up">▶</button>
        </div>
      </div>

      <div class="section-sub-header">퍼팅 세기</div>

      <div class="control-label">
        <div class="speed-toggle-row">
          <button class="toggle-btn active" id="btn-speed-mode">볼 속도</button>
          <button class="toggle-btn" id="btn-dist-mode">거리로 조절하기</button>
        </div>
        <div class="arrow-row">
          <button class="arrow-btn" id="speed-down">◀</button>
          <span class="arrow-value" id="speed-val">5.5 ft/s</span>
          <button class="arrow-btn" id="speed-up">▶</button>
        </div>
      </div>

      <div class="control-label">
        각도
        <div class="slider-row">
          <button class="arrow-btn" id="angle-down">◀</button>
          <input type="range" id="ctrl-angle" min="-30" max="30" step="0.5" value="0">
          <button class="arrow-btn" id="angle-up">▶</button>
          <span id="ctrl-angle-val" class="slider-value">0&deg;</span>
        </div>
      </div>
    </div>

    <div class="control-section">
      <div class="section-label"><span class="emoji">⛳</span> Green Conditions</div>

      <label class="control-label">
        그린빠르기
        <div class="slider-row">
          <input type="range" id="ctrl-stimp" min="6" max="14" step="0.5" value="10">
          <span id="ctrl-stimp-val" class="slider-value">${feetToMetersStimp(10)} (Medium)</span>
        </div>
        <div class="stimp-presets">
          <button data-stimp="8" class="preset-btn">Slow</button>
          <button data-stimp="10" class="preset-btn">Medium</button>
          <button data-stimp="12" class="preset-btn">Fast</button>
          <button data-stimp="13" class="preset-btn">Tour</button>
        </div>
      </label>

      <label class="control-label">
        경사도
        <div class="slider-row">
          <input type="range" id="ctrl-slope" min="0" max="5" step="0.5" value="2">
          <span id="ctrl-slope-val" class="slider-value">2%</span>
        </div>
      </label>

      <div class="control-label">
        경사 방향 (시계 시스템)
        <div id="clock-dial-container" class="clock-container"></div>
        <div id="clock-label" class="clock-label">6시</div>
      </div>
    </div>

    <div class="control-section">
      <div class="section-label"><span class="emoji">🎯</span> 오차범위</div>

      <div class="control-label">
        거리 오차범위
        <div class="option-buttons" id="speed-error-btns">
          ${speedErrorOptions.map((v, i) => `<button class="opt-btn ${v === speedErrorPct ? 'active' : ''}" data-idx="${i}">${v}%</button>`).join('')}
        </div>
      </div>

      <div class="control-label">
        방향 오차범위
        <div class="option-buttons" id="angle-error-btns">
          ${angleErrorOptions.map((o, i) => `<button class="opt-btn ${i === angleErrorIdx ? 'active' : ''}" data-idx="${i}">${o.label}</button>`).join('')}
        </div>
      </div>
    </div>

    <div class="control-section action-buttons">
      <button id="btn-putt" class="btn-primary">Putt!</button>
      <button id="btn-clear" class="btn-secondary">Clear</button>
    </div>

    <div class="control-section">
      <div class="section-label"><span class="emoji">🌿</span> Mode</div>
      <div class="mode-toggle">
        <button id="btn-mode-single" class="mode-btn active">한번 퍼팅하기</button>
        <button id="btn-mode-mc" class="mode-btn">통계 내기</button>
      </div>

      <div id="mc-options" class="mc-options hidden">
        <label class="control-label">
          퍼팅 갯수
          <div class="slider-row">
            <input type="range" id="ctrl-mc-count" min="50" max="1000" step="50" value="200">
            <span id="ctrl-mc-count-val" class="slider-value">200</span>
          </div>
        </label>
      </div>
    </div>

    <div id="stats-container"></div>
  `;

  // Helpers
  function fireParamChange() {
    if (paramChangeCallback) paramChangeCallback();
  }

  function updateDistDisplay() {
    container.querySelector('#dist-val').textContent = `${feetToYards(distance)} 야드`;
  }

  function updateSpeedDisplay() {
    if (speedMode === 'speed') {
      container.querySelector('#speed-val').textContent = `${ballSpeed.toFixed(1)} ft/s`;
    } else {
      container.querySelector('#speed-val').textContent = `${feetToYards(intendedDistance)} 야드`;
    }
  }

  // --- Distance arrows ---
  container.querySelector('#dist-down').addEventListener('click', () => {
    distance = Math.max(1, distance - 1);
    updateDistDisplay();
    fireParamChange();
  });
  container.querySelector('#dist-up').addEventListener('click', () => {
    distance = Math.min(30, distance + 1);
    updateDistDisplay();
    fireParamChange();
  });

  // --- Speed mode toggle ---
  const btnSpeedMode = container.querySelector('#btn-speed-mode');
  const btnDistMode = container.querySelector('#btn-dist-mode');

  btnSpeedMode.addEventListener('click', () => {
    speedMode = 'speed';
    btnSpeedMode.classList.add('active');
    btnDistMode.classList.remove('active');
    updateSpeedDisplay();
    fireParamChange();
  });
  btnDistMode.addEventListener('click', () => {
    speedMode = 'distance';
    btnDistMode.classList.add('active');
    btnSpeedMode.classList.remove('active');
    // sync intended distance from current speed
    intendedDistance = Math.round(speedToDistance(ballSpeed) * 2) / 2;
    updateSpeedDisplay();
    fireParamChange();
  });

  // --- Speed / intended distance arrows ---
  container.querySelector('#speed-down').addEventListener('click', () => {
    if (speedMode === 'speed') {
      ballSpeed = Math.max(0.1, Math.round((ballSpeed - 0.1) * 10) / 10);
    } else {
      intendedDistance = Math.max(0.5, Math.round((intendedDistance - 0.5) * 2) / 2);
      ballSpeed = distanceToSpeed(intendedDistance);
    }
    updateSpeedDisplay();
    fireParamChange();
  });
  container.querySelector('#speed-up').addEventListener('click', () => {
    if (speedMode === 'speed') {
      ballSpeed = Math.min(15, Math.round((ballSpeed + 0.1) * 10) / 10);
    } else {
      intendedDistance = Math.min(50, Math.round((intendedDistance + 0.5) * 2) / 2);
      ballSpeed = distanceToSpeed(intendedDistance);
    }
    updateSpeedDisplay();
    fireParamChange();
  });

  // --- Aim angle slider + arrow buttons ---
  const angleInput = container.querySelector('#ctrl-angle');
  const angleVal = container.querySelector('#ctrl-angle-val');
  angleInput.addEventListener('input', () => {
    aimAngle = parseFloat(angleInput.value);
    angleVal.innerHTML = `${aimAngle}&deg;`;
    fireParamChange();
  });

  container.querySelector('#angle-down').addEventListener('click', () => {
    aimAngle = Math.max(-30, Math.round((aimAngle - 0.5) * 2) / 2);
    angleInput.value = aimAngle;
    angleVal.innerHTML = `${aimAngle}&deg;`;
    fireParamChange();
  });
  container.querySelector('#angle-up').addEventListener('click', () => {
    aimAngle = Math.min(30, Math.round((aimAngle + 0.5) * 2) / 2);
    angleInput.value = aimAngle;
    angleVal.innerHTML = `${aimAngle}&deg;`;
    fireParamChange();
  });

  // --- Stimpmeter ---
  const stimpInput = container.querySelector('#ctrl-stimp');
  const stimpVal = container.querySelector('#ctrl-stimp-val');
  function updateStimpLabel(v) {
    const num = parseFloat(v);
    let label = '';
    if (num <= 8) label = 'Slow';
    else if (num <= 10) label = 'Medium';
    else if (num <= 12) label = 'Fast';
    else label = 'Tournament';
    stimpVal.textContent = `${feetToMetersStimp(num)} (${label})`;
  }
  stimpInput.addEventListener('input', () => {
    stimpmeter = parseFloat(stimpInput.value);
    updateStimpLabel(stimpInput.value);
    // recalc speed if in intended distance mode
    if (speedMode === 'distance') {
      ballSpeed = distanceToSpeed(intendedDistance);
      updateSpeedDisplay();
    }
    fireParamChange();
  });

  container.querySelectorAll('[data-stimp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stimpInput.value = btn.dataset.stimp;
      stimpmeter = parseFloat(btn.dataset.stimp);
      updateStimpLabel(btn.dataset.stimp);
      if (speedMode === 'distance') {
        ballSpeed = distanceToSpeed(intendedDistance);
        updateSpeedDisplay();
      }
      fireParamChange();
    });
  });

  // --- Slope slider ---
  const slopeInput = container.querySelector('#ctrl-slope');
  const slopeVal = container.querySelector('#ctrl-slope-val');
  slopeInput.addEventListener('input', () => {
    slopePercent = parseFloat(slopeInput.value);
    slopeVal.textContent = `${slopePercent}%`;
    fireParamChange();
  });

  // --- Clock dial ---
  const clockContainer = container.querySelector('#clock-dial-container');
  const clockLabel = container.querySelector('#clock-label');
  const clockDial = createClockDial(clockContainer, (hour) => {
    clockLabel.textContent = `${hour}시`;
    fireParamChange();
  });

  // --- Speed error buttons ---
  const speedErrBtns = container.querySelector('#speed-error-btns');
  speedErrBtns.addEventListener('click', (e) => {
    const btn = e.target.closest('.opt-btn');
    if (!btn) return;
    speedErrBtns.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    speedErrorPct = speedErrorOptions[parseInt(btn.dataset.idx)];
    fireParamChange();
  });

  // --- Angle error buttons ---
  const angleErrBtns = container.querySelector('#angle-error-btns');
  angleErrBtns.addEventListener('click', (e) => {
    const btn = e.target.closest('.opt-btn');
    if (!btn) return;
    angleErrBtns.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    angleErrorIdx = parseInt(btn.dataset.idx);
    fireParamChange();
  });

  // --- Mode toggle ---
  const btnSingle = container.querySelector('#btn-mode-single');
  const btnMC = container.querySelector('#btn-mode-mc');
  const mcOptions = container.querySelector('#mc-options');

  btnSingle.addEventListener('click', () => {
    mode = 'single';
    btnSingle.classList.add('active');
    btnMC.classList.remove('active');
    mcOptions.classList.add('hidden');
  });
  btnMC.addEventListener('click', () => {
    mode = 'montecarlo';
    btnMC.classList.add('active');
    btnSingle.classList.remove('active');
    mcOptions.classList.remove('hidden');
  });

  // MC count slider
  const mcCountInput = container.querySelector('#ctrl-mc-count');
  const mcCountVal = container.querySelector('#ctrl-mc-count-val');
  mcCountInput.addEventListener('input', () => {
    mcCount = parseInt(mcCountInput.value);
    mcCountVal.textContent = mcCount;
  });

  // --- Action buttons ---
  container.querySelector('#btn-putt').addEventListener('click', () => {
    if (puttCallback) puttCallback();
  });
  container.querySelector('#btn-clear').addEventListener('click', () => {
    if (clearCallback) clearCallback();
  });

  // --- Stats panel ---
  const statsContainer = container.querySelector('#stats-container');
  createStatsPanel(statsContainer);

  return {
    getParams() {
      // speed error: 95% range = speedErrorPct% of speed → σ = (speedErrorPct/200) * speed
      const speedStdDev = (speedErrorPct / 200) * ballSpeed;
      const angleStdDev = angleErrorOptions[angleErrorIdx].sigma;

      return {
        distance,
        speed: ballSpeed,
        intendedDistance: speedToDistance(ballSpeed),
        angle: aimAngle,
        stimpmeter,
        slopePercent,
        clockPosition: clockDial.getValue(),
        speedStdDev,
        angleStdDev,
        mcCount,
        mode,
      };
    },
    onPutt(cb) { puttCallback = cb; },
    onClear(cb) { clearCallback = cb; },
    onParamChange(cb) { paramChangeCallback = cb; },

    // Programmatic setters (for click-to-aim)
    setDistance(d) {
      distance = Math.max(1, Math.min(30, Math.round(d)));
      updateDistDisplay();
    },
    setAngle(a) {
      aimAngle = Math.max(-30, Math.min(30, Math.round(a * 2) / 2));
      angleInput.value = aimAngle;
      angleVal.innerHTML = `${aimAngle}&deg;`;
    },
    // Set ball speed from a clicked distance (intended flat-green travel distance)
    setIntendedSpeed(clickDist) {
      ballSpeed = Math.max(0.1, Math.min(15, distanceToSpeed(clickDist)));
      ballSpeed = Math.round(ballSpeed * 10) / 10;
      if (speedMode === 'distance') {
        intendedDistance = Math.round(clickDist * 2) / 2;
      }
      updateSpeedDisplay();
    },
  };
}
