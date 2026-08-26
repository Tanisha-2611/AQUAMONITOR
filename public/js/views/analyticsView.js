/**
 * Analytics View Controller
 */

const AnalyticsView = {
  init() {
    window.addEventListener('resize', () => {
      if (document.getElementById('analytics-view')?.classList.contains('active')) {
        this.renderCharts();
      }
    });
  },

  trendData: [],
  distributionData: {},

  async load() {
    try {
      const [overviewRes, trendsRes, locsRes] = await Promise.all([
        API.analytics.getOverview(),
        API.analytics.getTrends({ limit: 15 }),
        API.analytics.getLocations()
      ]);

      this.renderAverages(overviewRes.averages);
      this.trendData = trendsRes.data || [];
      this.distributionData = overviewRes.distribution || {};

      this.renderCharts();
      this.renderLocationTable(locsRes.locations);
    } catch (err) {
      console.error('Error loading analytics:', err);
      window.app.showToast('Failed to load analytics data', 'error');
    }
  },

  renderAverages(averages = {}) {
    const phEl = document.getElementById('analytics-avg-ph');
    const tdsEl = document.getElementById('analytics-avg-tds');
    const tempEl = document.getElementById('analytics-avg-temp');
    const turbEl = document.getElementById('analytics-avg-turb');

    if (phEl) phEl.textContent = averages.avgPh !== undefined ? averages.avgPh : '7.2';
    if (tdsEl) tdsEl.textContent = averages.avgTds !== undefined ? averages.avgTds : '220';
    if (tempEl) tempEl.textContent = averages.avgTemp !== undefined ? averages.avgTemp : '23.5';
    if (turbEl) turbEl.textContent = averages.avgTurbidity !== undefined ? averages.avgTurbidity : '1.1';
  },

  renderCharts() {
    if (!this.trendData || this.trendData.length === 0) return;

    // 1. pH Trend Line Chart
    AquaticCharts.renderLineChart('chart-ph-trends', this.trendData, {
      key: 'ph',
      unit: 'pH',
      color: '#00d2ff',
      min: 5.0,
      max: 9.5,
      decimals: 1
    });

    // 2. TDS Trend Line Chart
    AquaticCharts.renderLineChart('chart-tds-trends', this.trendData, {
      key: 'tds',
      unit: 'mg/L',
      color: '#14b8a6',
      min: 100,
      max: 800,
      decimals: 0
    });

    // 3. Water Quality Distribution Donut Chart
    AquaticCharts.renderDonutChart('chart-quality-donut', this.distributionData);
  },

  renderLocationTable(locations = []) {
    const tbody = document.getElementById('analytics-locations-tbody');
    if (!tbody) return;

    if (locations.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 20px;">No location comparisons available.</td></tr>`;
      return;
    }

    tbody.innerHTML = locations.map(loc => {
      let healthBadge = 'badge-good';
      if (loc.avgHealth < 65) healthBadge = 'badge-poor';
      else if (loc.avgHealth < 85) healthBadge = 'badge-moderate';

      return `
        <tr>
          <td><strong style="color: var(--text-white);">${loc.location}</strong></td>
          <td><span class="badge badge-cyan">${loc.sampleCount} Samples</span></td>
          <td><span class="badge ${healthBadge}">${loc.avgHealth}%</span></td>
          <td>${loc.avgPh} pH</td>
          <td>${loc.avgTds} mg/L</td>
          <td>${loc.avgTurbidity} NTU</td>
        </tr>
      `;
    }).join('');
  }
};

window.AnalyticsView = AnalyticsView;
