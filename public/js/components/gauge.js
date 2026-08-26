/**
 * Water Health Index Circular Gauge Component
 */

class HealthGauge {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.radius = 60;
    this.circumference = 2 * Math.PI * this.radius; // ~377
  }

  render(score = 94, status = 'GOOD') {
    if (!this.container) return;

    const clampedScore = Math.min(100, Math.max(0, Math.round(score)));
    const offset = this.circumference - (clampedScore / 100) * this.circumference;

    let strokeColorStart = '#0284c7';
    let strokeColorEnd = '#00d2ff';
    let badgeClass = 'badge-good';
    let badgeText = status;

    if (status === 'POOR' || clampedScore < 65) {
      strokeColorStart = '#dc2626';
      strokeColorEnd = '#ef4444';
      badgeClass = 'badge-poor';
      badgeText = 'POOR';
    } else if (status === 'MODERATE' || clampedScore < 85) {
      strokeColorStart = '#d97706';
      strokeColorEnd = '#f59e0b';
      badgeClass = 'badge-moderate';
      badgeText = 'MODERATE';
    }

    this.container.innerHTML = `
      <svg class="gauge-svg" viewBox="0 0 140 140">
        <defs>
          <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${strokeColorStart}" />
            <stop offset="100%" stop-color="${strokeColorEnd}" />
          </linearGradient>
        </defs>
        <circle class="gauge-track" cx="70" cy="70" r="${this.radius}" />
        <circle 
          class="gauge-progress" 
          cx="70" 
          cy="70" 
          r="${this.radius}" 
          style="stroke-dasharray: ${this.circumference}; stroke-dashoffset: ${offset}; stroke: url(#gaugeGradient);" 
        />
      </svg>
      <div class="gauge-center-content">
        <span class="gauge-percent">${clampedScore}%</span>
        <span class="badge ${badgeClass} gauge-status-badge">${badgeText}</span>
      </div>
    `;
  }
}

window.HealthGauge = HealthGauge;
