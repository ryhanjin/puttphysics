import { createClockDial } from './clockDial.js';
import { createStatsPanel } from './statsPanel.js';

/**
 * Build the control panel UI and return an object with:
 *   getParams() — returns current simulation parameters
 *   onPutt(callback) — register putt button handler
 *   onClear(callback) — register clear button handler
 *   statsPanel — reference to stats panel for updates
 */
export function buildControls(container) {
  let puttCallback = null;
  let clearCallback = null;

  container.innerHTML = `
    <div class="panel-title">Putt Physics</div>

    <div class="control-section">
      <div class="section-label">Putt Settings</div>

      <label class="control-label">
        Distance to Hole
        <div class="slider-row">
          <input type="range" id="ctrl-distance" min="1" max="30" step="0.5" value="10">
          <span id="ctrl-distance-val" class="slider-value">10 ft</span>
        </div>
      </label>

      <label class="control-label">
        Ball Speed
        <div class="slider-row">
          <input type="range" id="ctrl-speed" min="1" max="15" step="0.1" value="5.5">
          <span id="ctrl-speed-val" class="slider-value">5.5 ft/s</span>
        </div>
      </label>

      <label class="control-label">
        Aim Angle
        <div class="slider-row">
          <input type="range" id="ctrl-angle" min="-30" max="30" step="0.5" value="0">
          <span id="ctrl-angle-val" class="slider-value">0&deg;</span>
        </div>
      </label>
    </div>

    <div class="control-section">
      <div class="section-label">Green</div>

      <label class="control-label">
        Green Speed (Stimpmeter)
        <div class="slider-row">
          <input type="range" id="ctrl-stimp" min="6" max="14" step="0.5" value="10">
          <span id="ctrl-stimp-val" class="slider-value">10 (Medium)</span>
        </div>
        <div class="stimp-presets">
          <button data-stimp="8" class="preset-btn">Slow</button>
          <button data-stimp="10" class="preset-btn">Medium</button>
          <button data-stimp="12" class="preset-btn">Fast</button>
          <button data-stimp="13" class="preset-btn">Tour</button>
        </div>
      </label>

      <label class="control-label">
        Slope
        <div class="slider-row">
          <input type="range" id="ctrl-slope" min="0" max="5" step="0.5" value="2">
          <span id="ctrl-slope-val" class="slider-value">2%</span>
        </div>
      </label>

      <div class="control-label">
        Slope Direction (Clock)
        <div id="clock-dial-container" class="clock-container"></div>
        <div id="clock-label" class="clock-label">6 o'clock (Uphill)</div>
      </div>
    </div>

    <div class="control-section">
      <div class="section-label">Error Model</div>

      <label class="control-label">
        Speed Std Dev
        <div class="slider-row">
          <input type="range" id="ctrl-speed-err" min="0" max="2" step="0.05" value="0.3">
          <span id="ctrl-speed-err-val" class="slider-value">0.3 ft/s</span>
        </div>
      </label>

      <label class="control-label">
        Direction Std Dev
        <div class="slider-row">
          <input type="range" id="ctrl-angle-err" min="0" max="5" step="0.1" value="1">
          <span id="ctrl-angle-err-val" class="slider-value">1.0&deg;</span>
        </div>
      </label>
    </div>

    <div class="control-section">
      <div class="section-label">Mode</div>
      <div class="mode-toggle">
        <button id="btn-mode-single" class="mode-btn active">Single Putt</button>
        <button id="btn-mode-mc" class="mode-btn">Monte Carlo</button>
      </div>

      <div id="mc-options" class="mc-options hidden">
        <label class="control-label">
          Number of Putts
          <div class="slider-row">
            <input type="range" id="ctrl-mc-count" min="50" max="1000" step="50" value="200">
            <span id="ctrl-mc-count-val" class="slider-value">200</span>
          </div>
        </label>
      </div>
    </div>

    <div class="control-section action-buttons">
      <button id="btn-putt" class="btn-primary">Putt!</button>
      <button id="btn-clear" class="btn-secondary">Clear</button>
    </div>

    <div id="stats-container"></div>
  `;

  // Wire up sliders
  function wireSlider(id, valId, formatter) {
    const input = container.querySelector(`#${id}`);
    const valSpan = container.querySelector(`#${valId}`);
    input.addEventListener('input', () => {
      valSpan.innerHTML = formatter(input.value);
    });
  }

  wireSlider('ctrl-distance', 'ctrl-distance-val', (v) => `${v} ft`);
  wireSlider('ctrl-speed', 'ctrl-speed-val', (v) => `${v} ft/s`);
  wireSlider('ctrl-angle', 'ctrl-angle-val', (v) => `${v}&deg;`);
  wireSlider('ctrl-slope', 'ctrl-slope-val', (v) => `${v}%`);
  wireSlider('ctrl-speed-err', 'ctrl-speed-err-val', (v) => `${v} ft/s`);
  wireSlider('ctrl-angle-err', 'ctrl-angle-err-val', (v) => `${v}&deg;`);
  wireSlider('ctrl-mc-count', 'ctrl-mc-count-val', (v) => v);

  // Stimpmeter slider + presets
  const stimpInput = container.querySelector('#ctrl-stimp');
  const stimpVal = container.querySelector('#ctrl-stimp-val');
  function updateStimpLabel(v) {
    const num = parseFloat(v);
    let label = '';
    if (num <= 8) label = 'Slow';
    else if (num <= 10) label = 'Medium';
    else if (num <= 12) label = 'Fast';
    else label = 'Tournament';
    stimpVal.textContent = `${v} (${label})`;
  }
  stimpInput.addEventListener('input', () => updateStimpLabel(stimpInput.value));

  container.querySelectorAll('[data-stimp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stimpInput.value = btn.dataset.stimp;
      updateStimpLabel(btn.dataset.stimp);
    });
  });

  // Clock dial
  const clockContainer = container.querySelector('#clock-dial-container');
  const clockLabel = container.querySelector('#clock-label');
  const clockDial = createClockDial(clockContainer, (hour) => {
    const labels = {
      12: 'Downhill',
      6: 'Uphill',
      3: 'Sidehill Right',
      9: 'Sidehill Left',
    };
    const label = labels[hour] || `${hour} o'clock`;
    clockLabel.textContent = `${hour} o'clock (${label})`;
  });

  // Mode toggle
  const btnSingle = container.querySelector('#btn-mode-single');
  const btnMC = container.querySelector('#btn-mode-mc');
  const mcOptions = container.querySelector('#mc-options');
  let mode = 'single';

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

  // Action buttons
  container.querySelector('#btn-putt').addEventListener('click', () => {
    if (puttCallback) puttCallback();
  });
  container.querySelector('#btn-clear').addEventListener('click', () => {
    if (clearCallback) clearCallback();
  });

  // Stats panel
  const statsContainer = container.querySelector('#stats-container');
  createStatsPanel(statsContainer);

  return {
    getParams() {
      return {
        distance: parseFloat(container.querySelector('#ctrl-distance').value),
        speed: parseFloat(container.querySelector('#ctrl-speed').value),
        angle: parseFloat(container.querySelector('#ctrl-angle').value),
        stimpmeter: parseFloat(container.querySelector('#ctrl-stimp').value),
        slopePercent: parseFloat(container.querySelector('#ctrl-slope').value),
        clockPosition: clockDial.getValue(),
        speedStdDev: parseFloat(container.querySelector('#ctrl-speed-err').value),
        angleStdDev: parseFloat(container.querySelector('#ctrl-angle-err').value),
        mcCount: parseInt(container.querySelector('#ctrl-mc-count').value),
        mode,
      };
    },
    onPutt(cb) {
      puttCallback = cb;
    },
    onClear(cb) {
      clearCallback = cb;
    },
  };
}
