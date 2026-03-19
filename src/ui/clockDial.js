/**
 * Interactive clock-face dial for selecting slope direction.
 * Renders on a <canvas> element. Click/drag to set position.
 * Korean version: 높음/낮음, arrow points toward center.
 */
export function createClockDial(container, onChange) {
  const size = 150;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.style.cursor = 'pointer';
  container.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  let currentHour = 6; // default: uphill

  function draw() {
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 10;

    ctx.clearRect(0, 0, size, size);

    // Background circle
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#FAFAFA';
    ctx.fill();
    ctx.strokeStyle = '#E0E0E0';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Hour ticks and labels
    for (let h = 1; h <= 12; h++) {
      const angle = ((h - 3) * 30 * Math.PI) / 180; // 12 o'clock at top
      const tickInner = radius - 10;
      const tickOuter = radius - 3;
      const x1 = cx + tickInner * Math.cos(angle);
      const y1 = cy + tickInner * Math.sin(angle);
      const x2 = cx + tickOuter * Math.cos(angle);
      const y2 = cy + tickOuter * Math.sin(angle);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = '#CCCCCC';
      ctx.lineWidth = h % 3 === 0 ? 3 : 1;
      ctx.stroke();

      // Labels for 12, 3, 6, 9
      if (h % 3 === 0) {
        const labelR = radius - 22;
        const lx = cx + labelR * Math.cos(angle);
        const ly = cy + labelR * Math.sin(angle);
        ctx.fillStyle = '#999999';
        ctx.font = "12px 'Jua', 'Fredoka', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(h.toString(), lx, ly);
      }
    }

    // Slope direction labels — Korean: 높음 (high) at 12, 낮음 (low) at 6
    ctx.fillStyle = '#7A7A7A';
    ctx.font = "9px 'Jua', 'Fredoka', sans-serif";
    ctx.textAlign = 'center';
    ctx.fillText('높음', cx, cy - radius + 30);
    ctx.fillText('낮음', cx, cy + radius - 25);

    // Arrow indicating current clock position
    // REVERSED: arrow points from outer edge TOWARD center
    const hourAngle = ((currentHour - 3) * 30 * Math.PI) / 180;
    const arrowStart = radius - 30; // start at outer end
    const sx = cx + arrowStart * Math.cos(hourAngle);
    const sy = cy + arrowStart * Math.sin(hourAngle);

    // Arrow shaft — from outer point toward center
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cx, cy);
    ctx.strokeStyle = '#E62310';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Arrow head — at center end (pointing toward center)
    const headLen = 10;
    const headAngle = 0.4;
    // The arrow head points toward center, so the head is at (cx, cy)
    // and the "back" direction is the hourAngle direction (from center outward)
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + headLen * Math.cos(hourAngle - headAngle),
      cy + headLen * Math.sin(hourAngle - headAngle)
    );
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + headLen * Math.cos(hourAngle + headAngle),
      cy + headLen * Math.sin(hourAngle + headAngle)
    );
    ctx.strokeStyle = '#E62310';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Center dot
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#E62310';
    ctx.fill();
  }

  function getHourFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    let angle = Math.atan2(y, x);
    // Convert to clock hours (12 at top, clockwise)
    let hour = ((angle * 180) / Math.PI + 90) / 30;
    if (hour < 0) hour += 12;
    if (hour < 1) hour += 12;
    // Snap to nearest hour
    hour = Math.round(hour);
    if (hour > 12) hour = 12;
    if (hour < 1) hour = 1;
    return hour;
  }

  let dragging = false;
  canvas.addEventListener('mousedown', (e) => {
    dragging = true;
    currentHour = getHourFromEvent(e);
    draw();
    onChange(currentHour);
  });
  canvas.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    currentHour = getHourFromEvent(e);
    draw();
    onChange(currentHour);
  });
  canvas.addEventListener('mouseup', () => {
    dragging = false;
  });
  canvas.addEventListener('mouseleave', () => {
    dragging = false;
  });

  draw();

  return {
    getValue: () => currentHour,
    setValue: (h) => {
      currentHour = h;
      draw();
    },
  };
}
