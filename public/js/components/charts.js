/**
 * Aquatic Charts Engine (Pure HTML5 Canvas)
 * High-performance, responsive line charts, area glows, and donut visualizers with aquatic palettes.
 */

const AquaticCharts = {
  /**
   * Render Line Trend Chart with Area Glow
   */
  renderLineChart(canvasId, data = [], options = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    
    // Set internal resolution
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    ctx.clearRect(0, 0, width, height);

    if (data.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No historical sample data available', width / 2, height / 2);
      return;
    }

    const padding = { top: 25, right: 25, bottom: 35, left: 45 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const key = options.key || 'ph';
    const unit = options.unit || 'pH';
    const color = options.color || '#00d2ff';
    const values = data.map(d => parseFloat(d[key]) || 0);

    const minVal = options.min !== undefined ? options.min : Math.floor(Math.min(...values) * 0.9);
    const maxVal = options.max !== undefined ? options.max : Math.ceil(Math.max(...values) * 1.1);
    const valRange = maxVal - minVal || 1;

    // Draw horizontal grid lines
    const gridLines = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px Space Grotesk, monospace';
    ctx.textAlign = 'right';

    for (let i = 0; i <= gridLines; i++) {
      const y = padding.top + (chartHeight / gridLines) * i;
      const val = (maxVal - (valRange / gridLines) * i).toFixed(options.decimals || 1);

      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();

      ctx.fillText(`${val}`, padding.left - 8, y + 4);
    }

    // Calculate Points
    const points = data.map((d, i) => {
      const x = padding.left + (chartWidth / (data.length - 1 || 1)) * i;
      const y = padding.top + chartHeight - ((parseFloat(d[key]) - minVal) / valRange) * chartHeight;
      return { x, y, data: d, val: parseFloat(d[key]) };
    });

    // Draw Gradient Area Fill Under Line
    if (points.length > 1) {
      const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartHeight);
      gradient.addColorStop(0, `${color}33`); // 20% opacity
      gradient.addColorStop(1, `${color}00`); // 0% opacity

      ctx.beginPath();
      ctx.moveTo(points[0].x, padding.top + chartHeight);
      ctx.lineTo(points[0].x, points[0].y);

      for (let i = 1; i < points.length; i++) {
        // Smooth curve
        const prev = points[i - 1];
        const curr = points[i];
        const cx = (prev.x + curr.x) / 2;
        ctx.bezierCurveTo(cx, prev.y, cx, curr.y, curr.x, curr.y);
      }

      ctx.lineTo(points[points.length - 1].x, padding.top + chartHeight);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
    }

    // Draw Main Line
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.moveTo(points[0].x, points[0].y);

    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cx = (prev.x + curr.x) / 2;
      ctx.bezierCurveTo(cx, prev.y, cx, curr.y, curr.x, curr.y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0; // Reset shadow

    // Draw Data Points & X-Axis Labels
    ctx.textAlign = 'center';
    ctx.font = '10px Space Grotesk, monospace';

    points.forEach((p, i) => {
      // Outer point glow
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#061727';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Show dates for selected intervals
      const step = Math.ceil(data.length / 5);
      if (i % step === 0 || i === data.length - 1) {
        ctx.fillStyle = '#64748b';
        const dateText = (p.data.sample_date || '').slice(5); // MM-DD
        ctx.fillText(dateText, p.x, height - 12);
      }
    });
  },

  /**
   * Render Donut Chart for Water Quality Distribution (Good / Mod / Poor)
   */
  renderDonutChart(canvasId, distribution = { GOOD: 10, MODERATE: 3, POOR: 2 }) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;
    ctx.clearRect(0, 0, width, height);

    const total = (distribution.GOOD || 0) + (distribution.MODERATE || 0) + (distribution.POOR || 0);
    if (total === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No distribution data', width / 2, height / 2);
      return;
    }

    const centerX = width / 2;
    const centerY = height / 2;
    const outerRadius = Math.min(centerX, centerY) - 20;
    const innerRadius = outerRadius * 0.64;

    const slices = [
      { label: 'GOOD', value: distribution.GOOD || 0, color: '#10b981', glow: 'rgba(16,185,129,0.4)' },
      { label: 'MODERATE', value: distribution.MODERATE || 0, color: '#f59e0b', glow: 'rgba(245,158,11,0.4)' },
      { label: 'POOR', value: distribution.POOR || 0, color: '#ef4444', glow: 'rgba(239,68,68,0.4)' }
    ];

    let startAngle = -Math.PI / 2;

    slices.forEach(slice => {
      if (slice.value === 0) return;
      const sliceAngle = (slice.value / total) * (Math.PI * 2);
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.arc(centerX, centerY, outerRadius, startAngle, endAngle);
      ctx.arc(centerX, centerY, innerRadius, endAngle, startAngle, true);
      ctx.closePath();

      ctx.fillStyle = slice.color;
      ctx.fill();

      // Thin separation gap
      ctx.strokeStyle = '#081726';
      ctx.lineWidth = 3;
      ctx.stroke();

      startAngle = endAngle;
    });

    // Center text
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${total}`, centerX, centerY + 2);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px Space Grotesk, monospace';
    ctx.fillText('TOTAL SAMPLES', centerX, centerY + 16);
  }
};

window.AquaticCharts = AquaticCharts;
