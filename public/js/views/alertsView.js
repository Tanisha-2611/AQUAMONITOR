/**
 * Alerts View Controller
 */

const AlertsView = {
  currentStatus: 'ALL',
  currentSeverity: 'ALL',

  init() {
    const statusSelect = document.getElementById('alerts-filter-status');
    const severitySelect = document.getElementById('alerts-filter-severity');

    if (statusSelect) {
      statusSelect.addEventListener('change', (e) => {
        this.currentStatus = e.target.value;
        this.load();
      });
    }

    if (severitySelect) {
      severitySelect.addEventListener('change', (e) => {
        this.currentSeverity = e.target.value;
        this.load();
      });
    }
  },

  async load() {
    try {
      const res = await API.alerts.getAll({
        status: this.currentStatus,
        severity: this.currentSeverity
      });

      this.renderSummary(res);
      this.renderAlertsList(res.alerts);

      // Update badge in sidebar
      window.app.updateAlertBadge(res.activeCount);
    } catch (err) {
      console.error('Error loading alerts:', err);
      window.app.showToast('Failed to load water quality alerts', 'error');
    }
  },

  renderSummary(data) {
    const activeCountEl = document.getElementById('alerts-active-count');
    const criticalCountEl = document.getElementById('alerts-critical-count');
    const totalCountEl = document.getElementById('alerts-total-count');

    if (activeCountEl) activeCountEl.textContent = data.activeCount || 0;
    if (criticalCountEl) criticalCountEl.textContent = data.criticalCount || 0;
    if (totalCountEl) totalCountEl.textContent = data.totalCount || 0;
  },

  renderAlertsList(alerts = []) {
    const listEl = document.getElementById('alerts-list-container');
    if (!listEl) return;

    if (alerts.length === 0) {
      listEl.innerHTML = `
        <div class="glass-card" style="text-align: center; padding: 48px; color: var(--text-muted);">
          <div style="font-size: 32px; margin-bottom: 12px;">🌊</div>
          <h3 style="color: var(--text-white); margin-bottom: 6px;">All Water Parameters Clear</h3>
          <p>No threshold breach alerts matching current criteria.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = alerts.map(a => {
      const isCritical = a.severity === 'CRITICAL';
      const isResolved = a.status === 'RESOLVED';
      const cardClass = isResolved ? 'alert-card resolved' : (isCritical ? 'alert-card critical' : 'alert-card warning');

      return `
        <div class="${cardClass}">
          <div class="alert-main">
            <div class="alert-header-row">
              <span class="badge ${isCritical ? 'badge-poor' : 'badge-moderate'}">${a.severity}</span>
              <span class="alert-param-badge">${a.parameter}: ${a.value}</span>
              <span class="badge badge-muted">${a.sample_id}</span>
              ${isResolved ? `<span class="badge badge-good">RESOLVED</span>` : ''}
            </div>
            <div class="alert-message">${a.message}</div>
            <div class="alert-meta">
              <span>📍 ${a.location || 'Monitoring Site'}</span>
              <span>⚠️ Threshold: ${a.threshold}</span>
              <span>🕒 ${a.created_at || ''}</span>
              ${isResolved && a.resolved_by ? `<span>✅ Resolved by ${a.resolved_by}</span>` : ''}
            </div>
          </div>
          <div>
            ${!isResolved ? `
              <button class="btn btn-secondary" style="font-size: 12px; padding: 7px 14px;" onclick="window.AlertsView.resolveAlert(${a.id})">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                Mark as Resolved
              </button>
            ` : `
              <button class="btn btn-ghost" style="font-size: 12px;" disabled>Resolved</button>
            `}
          </div>
        </div>
      `;
    }).join('');
  },

  async resolveAlert(alertId) {
    try {
      const user = window.app.currentUser || { full_name: 'Dr. Sarah Marine' };
      const res = await API.alerts.resolve(alertId, user.full_name || user.username);
      window.app.showToast(res.message || 'Alert marked as resolved.', 'success');
      this.load();
      window.DashboardView.load();
    } catch (err) {
      window.app.showToast(err.message || 'Failed to resolve alert', 'error');
    }
  }
};

window.AlertsView = AlertsView;
