/**
 * Water Samples View Controller
 * Full DBMS Relational Data Table, Search, Multi-Filter, Pagination & Actions
 */

const SamplesView = {
  currentPage: 1,
  pageSize: 10,
  currentSortBy: 'sample_date',
  currentSortOrder: 'DESC',
  selectedDeleteId: null,

  init() {
    // Search input (with debounce)
    const searchInput = document.getElementById('samples-search-input');
    if (searchInput) {
      let timeout = null;
      searchInput.addEventListener('input', () => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          this.currentPage = 1;
          this.load();
        }, 300);
      });
    }

    // Filter controls
    const locationFilter = document.getElementById('filter-location');
    const statusFilter = document.getElementById('filter-status');
    const resetFiltersBtn = document.getElementById('btn-reset-filters');
    const addSampleBtn = document.getElementById('samples-add-btn');

    if (locationFilter) locationFilter.addEventListener('change', () => { this.currentPage = 1; this.load(); });
    if (statusFilter) statusFilter.addEventListener('change', () => { this.currentPage = 1; this.load(); });
    if (resetFiltersBtn) resetFiltersBtn.addEventListener('click', () => this.resetFilters());
    if (addSampleBtn) addSampleBtn.addEventListener('click', () => window.AddSampleView.openAddModal());

    // Delete confirmation modal button
    const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    if (confirmDeleteBtn) {
      confirmDeleteBtn.addEventListener('click', () => this.executeDelete());
    }
  },

  async load() {
    try {
      const search = document.getElementById('samples-search-input')?.value || '';
      const location = document.getElementById('filter-location')?.value || '';
      const status = document.getElementById('filter-status')?.value || '';
      const minPh = document.getElementById('filter-min-ph')?.value || '';
      const maxPh = document.getElementById('filter-max-ph')?.value || '';

      const res = await API.samples.getAll({
        search,
        location,
        status,
        minPh,
        maxPh,
        sortBy: this.currentSortBy,
        sortOrder: this.currentSortOrder,
        page: this.currentPage,
        limit: this.pageSize
      });

      this.renderTable(res.samples);
      this.renderPagination(res.total, res.page, res.totalPages);
      this.populateLocationFilter(res.locations);

      const countBadge = document.getElementById('samples-total-count');
      if (countBadge) countBadge.textContent = `${res.total} Records`;
    } catch (err) {
      console.error('Error loading samples:', err);
      window.app.showToast('Failed to load water samples from database', 'error');
    }
  },

  populateLocationFilter(locations = []) {
    const select = document.getElementById('filter-location');
    if (!select || select.options.length > 1) return;

    locations.forEach(loc => {
      const opt = document.createElement('option');
      opt.value = loc;
      opt.textContent = loc;
      select.appendChild(opt);
    });
  },

  resetFilters() {
    if (document.getElementById('samples-search-input')) document.getElementById('samples-search-input').value = '';
    if (document.getElementById('filter-location')) document.getElementById('filter-location').value = '';
    if (document.getElementById('filter-status')) document.getElementById('filter-status').value = '';
    if (document.getElementById('filter-min-ph')) document.getElementById('filter-min-ph').value = '';
    if (document.getElementById('filter-max-ph')) document.getElementById('filter-max-ph').value = '';
    this.currentPage = 1;
    this.load();
  },

  renderTable(samples = []) {
    const tbody = document.getElementById('samples-table-tbody');
    if (!tbody) return;

    if (samples.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 48px; color: var(--text-muted);">
            No matching water quality records found in the database.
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
          <td>
            <div class="table-location">${s.location}</div>
            ${s.notes ? `<div style="font-size: 11px; color: var(--text-muted);">${s.notes.slice(0, 32)}...</div>` : ''}
          </td>
          <td><strong>${s.ph}</strong> pH</td>
          <td><strong>${s.tds}</strong> mg/L</td>
          <td><strong>${s.temperature}</strong> °C</td>
          <td><strong>${s.turbidity}</strong> NTU</td>
          <td><span class="badge ${badgeClass}">${s.status}</span></td>
          <td style="color: var(--text-secondary); font-family: var(--font-mono); font-size: 12px;">
            ${s.sample_date}<br>
            <span style="color: var(--text-muted); font-size: 11px;">${s.sample_time || ''}</span>
          </td>
          <td>
            <div class="table-actions">
              <button class="btn-icon" title="View Sample Details" onclick="window.SamplesView.viewSample('${s.sample_id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
              <button class="btn-icon" title="Edit Water Sample" onclick="window.AddSampleView.openEditModal('${s.sample_id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button class="btn-icon" style="color: #f87171;" title="Delete Sample" onclick="window.SamplesView.confirmDelete('${s.sample_id}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  renderPagination(total, page, totalPages) {
    const wrap = document.getElementById('samples-pagination');
    if (!wrap) return;

    if (total === 0) {
      wrap.innerHTML = '';
      return;
    }

    const start = (page - 1) * this.pageSize + 1;
    const end = Math.min(page * this.pageSize, total);

    wrap.innerHTML = `
      <div>Showing <strong>${start}-${end}</strong> of <strong>${total}</strong> samples</div>
      <div class="pagination-pages">
        <button class="page-btn" ${page <= 1 ? 'disabled' : ''} onclick="window.SamplesView.goToPage(${page - 1})">‹</button>
        ${Array.from({ length: totalPages }, (_, i) => i + 1).map(p => `
          <button class="page-btn ${p === page ? 'active' : ''}" onclick="window.SamplesView.goToPage(${p})">${p}</button>
        `).join('')}
        <button class="page-btn" ${page >= totalPages ? 'disabled' : ''} onclick="window.SamplesView.goToPage(${page + 1})">›</button>
      </div>
    `;
  },

  goToPage(page) {
    this.currentPage = page;
    this.load();
  },

  async viewSample(sampleId) {
    try {
      const res = await API.samples.getById(sampleId);
      const s = res.sample;
      const evalData = res.evaluation;
      const alerts = res.alerts || [];

      const modalBody = document.getElementById('sample-detail-modal-body');
      if (!modalBody) return;

      let statusBadgeClass = 'badge-good';
      if (s.status === 'MODERATE') statusBadgeClass = 'badge-moderate';
      if (s.status === 'POOR') statusBadgeClass = 'badge-poor';

      modalBody.innerHTML = `
        <div style="margin-bottom: 20px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
            <div>
              <span class="badge badge-cyan" style="margin-bottom: 4px;">SAMPLE RECORD</span>
              <h2 style="font-family: var(--font-brand); font-size: 22px; color: var(--text-white); font-weight: 800;">
                WATER SAMPLE ${s.sample_id}
              </h2>
            </div>
            <span class="badge ${statusBadgeClass}" style="font-size: 13px; padding: 6px 14px;">
              ${s.status} (${s.health_index}%)
            </span>
          </div>
          <div style="display: flex; gap: 20px; font-size: 12px; color: var(--text-secondary);">
            <div><strong>Location:</strong> ${s.location}</div>
            <div><strong>Date:</strong> ${s.sample_date} ${s.sample_time || ''}</div>
          </div>
        </div>

        <!-- 4 Parameters Breakdown -->
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 20px;">
          <div class="glass-card" style="padding: 14px;">
            <div style="font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); text-transform: uppercase;">pH Level</div>
            <div style="font-size: 22px; font-weight: 700; color: var(--text-white); margin: 4px 0;">${s.ph} <span style="font-size: 13px; color: var(--text-secondary);">pH</span></div>
            <div style="font-size: 11px; color: ${evalData.parameters.ph.status === 'GOOD' ? '#10b981' : '#f59e0b'};">
              ● ${evalData.parameters.ph.label} (Score: ${evalData.parameters.ph.score}/100)
            </div>
          </div>

          <div class="glass-card" style="padding: 14px;">
            <div style="font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); text-transform: uppercase;">Total Dissolved Solids</div>
            <div style="font-size: 22px; font-weight: 700; color: var(--text-white); margin: 4px 0;">${s.tds} <span style="font-size: 13px; color: var(--text-secondary);">mg/L</span></div>
            <div style="font-size: 11px; color: ${evalData.parameters.tds.status === 'GOOD' ? '#10b981' : '#f59e0b'};">
              ● ${evalData.parameters.tds.label} (Score: ${evalData.parameters.tds.score}/100)
            </div>
          </div>

          <div class="glass-card" style="padding: 14px;">
            <div style="font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); text-transform: uppercase;">Water Temperature</div>
            <div style="font-size: 22px; font-weight: 700; color: var(--text-white); margin: 4px 0;">${s.temperature} <span style="font-size: 13px; color: var(--text-secondary);">°C</span></div>
            <div style="font-size: 11px; color: ${evalData.parameters.temperature.status === 'GOOD' ? '#10b981' : '#f59e0b'};">
              ● ${evalData.parameters.temperature.label} (Score: ${evalData.parameters.temperature.score}/100)
            </div>
          </div>

          <div class="glass-card" style="padding: 14px;">
            <div style="font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); text-transform: uppercase;">Turbidity / Cloudiness</div>
            <div style="font-size: 22px; font-weight: 700; color: var(--text-white); margin: 4px 0;">${s.turbidity} <span style="font-size: 13px; color: var(--text-secondary);">NTU</span></div>
            <div style="font-size: 11px; color: ${evalData.parameters.turbidity.status === 'GOOD' ? '#10b981' : '#f59e0b'};">
              ● ${evalData.parameters.turbidity.label} (Score: ${evalData.parameters.turbidity.score}/100)
            </div>
          </div>
        </div>

        ${s.notes ? `
          <div style="margin-bottom: 20px; padding: 12px 16px; background: rgba(6, 20, 36, 0.8); border-radius: var(--radius-sm); border: 1px solid var(--glass-border);">
            <div style="font-family: var(--font-mono); font-size: 10px; color: var(--text-muted); text-transform: uppercase; margin-bottom: 4px;">Operator Field Notes</div>
            <div style="font-size: 13px; color: var(--text-primary);">${s.notes}</div>
          </div>
        ` : ''}

        ${alerts.length > 0 ? `
          <div style="margin-top: 16px;">
            <div style="font-family: var(--font-mono); font-size: 11px; font-weight: 700; color: var(--status-poor); margin-bottom: 8px; text-transform: uppercase;">
              Associated Alerts (${alerts.length})
            </div>
            ${alerts.map(a => `
              <div style="padding: 10px 14px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: var(--radius-sm); margin-bottom: 6px; font-size: 12px;">
                <strong>${a.severity}:</strong> ${a.message} (Threshold: ${a.threshold})
              </div>
            `).join('')}
          </div>
        ` : ''}
      `;

      ModalManager.open('sample-detail-modal');
    } catch (err) {
      console.error('Error viewing sample detail:', err);
      window.app.showToast('Failed to load sample details', 'error');
    }
  },

  confirmDelete(sampleId) {
    this.selectedDeleteId = sampleId;
    const targetEl = document.getElementById('delete-target-id');
    if (targetEl) targetEl.textContent = sampleId;
    ModalManager.open('delete-confirm-modal');
  },

  async executeDelete() {
    if (!this.selectedDeleteId) return;
    try {
      const res = await API.samples.delete(this.selectedDeleteId);
      ModalManager.close();
      window.app.showToast(res.message || 'Water sample deleted successfully.', 'success');
      this.load();
      window.DashboardView.load();
    } catch (err) {
      window.app.showToast(err.message || 'Failed to delete sample', 'error');
    } finally {
      this.selectedDeleteId = null;
    }
  }
};

window.SamplesView = SamplesView;
