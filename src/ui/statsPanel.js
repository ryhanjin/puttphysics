let panelEl = null;

export function createStatsPanel(container) {
  panelEl = document.createElement('div');
  panelEl.id = 'stats-panel';
  panelEl.innerHTML = '<div class="stats-title">통계 결과</div><div class="stats-body">시뮬레이션을 실행하세요.</div>';
  container.appendChild(panelEl);
  return panelEl;
}

/**
 * Update stats panel with Monte Carlo results.
 * @param {Array<{x: number, y: number, holed: boolean}>} results
 * @param {{ x: number, y: number }} holePos
 */
export function updateStats(results, holePos) {
  if (!panelEl) return;

  const total = results.length;
  const holed = results.filter((r) => r.holed).length;
  const missed = results.filter((r) => !r.holed);

  let avgMissDist = 0;
  let shortCount = 0;
  let longCount = 0;
  let leftCount = 0;
  let rightCount = 0;

  for (const r of missed) {
    const dx = r.x - holePos.x;
    const dy = r.y - holePos.y;
    avgMissDist += Math.sqrt(dx * dx + dy * dy);
    if (dy < 0) shortCount++;
    else longCount++;
    if (dx < 0) leftCount++;
    else rightCount++;
  }
  if (missed.length > 0) avgMissDist /= missed.length;

  // Convert feet to yards for display
  const avgMissYards = (avgMissDist / 3).toFixed(2);
  const pctHoled = ((holed / total) * 100).toFixed(1);

  panelEl.innerHTML = `
    <div class="stats-title">통계 결과</div>
    <div class="stats-body">
      <div class="stat-row stat-big">
        <span class="stat-label">홀인</span>
        <span class="stat-value">${pctHoled}%</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">홀인/전체</span>
        <span class="stat-value">${holed} / ${total}</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">평균 오차 거리</span>
        <span class="stat-value">${avgMissYards} 야드</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat-row">
        <span class="stat-label">Short / Long</span>
        <span class="stat-value">${shortCount} / ${longCount}</span>
      </div>
      <div class="stat-row">
        <span class="stat-label">Left / Right</span>
        <span class="stat-value">${leftCount} / ${rightCount}</span>
      </div>
    </div>
  `;
}

export function clearStats() {
  if (!panelEl) return;
  panelEl.innerHTML = '<div class="stats-title">통계 결과</div><div class="stats-body">시뮬레이션을 실행하세요.</div>';
}
