/**
 * Dashboard View Controller
 */

const DashboardView = {
  gauge: null,

  init() {
    this.gauge = new HealthGauge('health-gauge-container');
    
    const addSampleBtn = document.getElementById('dash-add-sample-btn');
    if (addSampleBtn) {
      addSampleBtn.addEventListener('click', () => {
        window.AddSampleView.openAddModal();
      });
    }
  },

  async load() {
    try {
      const [overviewData, recentSamplesData] = await Promise.all([
        API.analytics.getOverview(),
        API.samples.getAll({ limit: 6, sortBy: 'sample_date', sortOrder: 'DESC' })
      ]);

      this.renderHealthIndex(overviewData.overallHealth);
      this.renderParameters(overviewData.currentMetrics);
      this.renderOverallBanner(overviewData.overallHealth);
      this.renderRecentTable(recentSamplesData.samples);

      // Update badge counts in sidebar
      window.app.updateAlertBadge(overviewData.activeAlerts);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      window.app.showToast('Failed to load dashboard data', 'error');
    }
  },

  renderHealthIndex(health) {
    if (!this.gauge) {
      this.gauge = new HealthGauge('health-gauge-container');
    }
    const score = health?.score !== undefined ? health.score : 94;
    const status = health?.status || 'GOOD';
    this.gauge.render(score, status);

    const descEl = document.getElementById('health-index-desc');
    if (descEl && health?.description) {
      descEl.textContent = health.description;
    }
  },

  renderOverallBanner(health) {
    const statusTextEl = document.getElementById('overall-status-text');
    const statusDescEl = document.getElementById('overall-status-desc');
    const statusIconEl = document.getElementById('overall-status-icon');

    const status = health?.status || 'GOOD';
    if (statusTextEl) statusTextEl.textContent = status;
    if (statusDescEl) statusDescEl.textContent = health?.description || 'Based on the currently stored water-quality parameters.';

    if (statusIconEl) {
      if (status === 'GOOD') {
        statusIconEl.className = 'banner-icon badge-good';
        statusIconEl.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
      } else if (status === 'MODERATE') {
        statusIconEl.className = 'banner-icon badge-moderate';
        statusIconEl.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
      } else {
        statusIconEl.className = 'banner-icon badge-poor';
        statusIconEl.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
      }
    }
  },

  renderParameters(metrics) {
    if (!metrics) return;

    // 1. pH
    this.updateParamCard('ph', metrics.ph.value, 'pH', metrics.ph.status, metrics.ph.label, metrics.ph.diff);
    // 2. TDS
    this.updateParamCard('tds', metrics.tds.value, 'mg/L', metrics.tds.status, metrics.tds.label, metrics.tds.diff);
    // 3. Temperature
    this.updateParamCard('temp', metrics.temperature.value, '°C', metrics.temperature.status, metrics.temperature.label, metrics.temperature.diff);
    // 4. Turbidity
    this.updateParamCard('turb', metrics.turbidity.value, 'NTU', metrics.turbidity.status, metrics.turbidity.label, metrics.turbidity.diff);
  },

  updateParamCard(prefix, value, unit, status, label, diff) {
    const valEl = document.getElementById(`param-${prefix}-val`);
    const statusTextEl = document.getElementById(`param-${prefix}-status`);
    const dotEl = document.getElementById(`param-${prefix}-dot`);
    const trendEl = document.getElementById(`param-${prefix}-trend`);

    if (valEl) valEl.textContent = value !== undefined ? value : '--';
    if (statusTextEl) statusTextEl.textContent = label || status || 'Normal';

    if (dotEl) {
      dotEl.className = 'status-dot';
      if (status === 'GOOD') dotEl.classList.add('dot-good');
      else if (status === 'MODERATE') dotEl.classList.add('dot-mod');
      else dotEl.classList.add('dot-poor');
    }

    if (trendEl && diff !== undefined) {
      const numDiff = parseFloat(diff);
      if (numDiff > 0) {
        trendEl.innerHTML = `<span style="color: #38bdf8;">▲ +${diff}</span>`;
      } else if (numDiff < 0) {
        trendEl.innerHTML = `<span style="color: #94a3b8;">▼ ${diff}</span>`;
      } else {
        trendEl.innerHTML = `<span>● Stable</span>`;
      }
    }
  },

  renderRecentTable(samples = []) {
    const tbody = document.getElementById('recent-samples-tbody');
    if (!tbody) return;

    if (samples.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 32px; color: var(--text-muted);">
            No water quality sample records found in database. Click "+ Add Water Sample" to insert your first record.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = samples.map(s => {
      let badgeClass = 'badge-good';
      if (s.status === 'MODERATE') badgeClass = 'badge-moderate';
      if (s.status === 'POOR') badgeClass = 'badge-poor';

      return `
        <tr>
          <td><span class="table-sample-id">${s.sample_id}</span></td>
          <td><span class="table-location">${s.location}</span></td>
          <td><strong>${s.ph}</strong> pH</td>
          <td><strong>${s.tds}</strong> mg/L</td>
          <td><strong>${s.temperature}</strong> °C</td>
          <td><strong>${s.turbidity}</strong> NTU</td>
          <td><span class="badge ${badgeClass}">${s.status}</span></td>
          <td style="color: var(--text-secondary); font-family: var(--font-mono); font-size: 12px;">${s.sample_date}</td>
          <td>
            <div class="table-actions">
              <button class="btn-icon" title="View Sample Details" onclick="window.SamplesView.viewSample('${s.sample_id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
              <button class="btn-icon" title="Edit Water Sample" onclick="window.AddSampleView.openEditModal('${s.sample_id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button class="btn-icon" style="color: #f87171;" title="Delete Record" onclick="window.SamplesView.confirmDelete('${s.sample_id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }
};

window.DashboardView = DashboardView;
