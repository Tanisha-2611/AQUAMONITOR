/**
 * Settings & Supabase Cloud Management View Controller
 */

const SettingsView = {
  init() {
    // Thresholds form
    const thresholdForm = document.getElementById('thresholds-form');
    if (thresholdForm) {
      thresholdForm.addEventListener('submit', (e) => this.handleSaveThresholds(e));
    }

    // Supabase config form
    const supabaseForm = document.getElementById('supabase-config-form');
    if (supabaseForm) {
      supabaseForm.addEventListener('submit', (e) => this.handleSaveSupabaseConfig(e));
    }

    // Supabase sync button
    const syncBtn = document.getElementById('btn-sync-supabase');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => this.handleSyncToSupabase());
    }

    // View SQL Schema button
    const viewSchemaBtn = document.getElementById('btn-view-sql-schema');
    if (viewSchemaBtn) {
      viewSchemaBtn.addEventListener('click', () => this.handleViewSqlSchema());
    }

    // Copy SQL Schema button
    const copySqlBtn = document.getElementById('btn-copy-sql-schema');
    if (copySqlBtn) {
      copySqlBtn.addEventListener('click', () => this.handleCopySqlSchema());
    }

    // Database Reset
    const resetDbBtn = document.getElementById('btn-reset-db');
    if (resetDbBtn) {
      resetDbBtn.addEventListener('click', () => this.handleResetDatabase());
    }

    // CSV & JSON Exports
    const exportCsvBtn = document.getElementById('btn-export-csv');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        window.location.href = '/api/samples/export/csv';
        window.app.showToast('Downloading water quality samples CSV...', 'info');
      });
    }

    const exportJsonBtn = document.getElementById('btn-export-json');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        window.location.href = '/api/samples/export/json';
        window.app.showToast('Downloading water quality samples JSON...', 'info');
      });
    }
  },

  async load() {
    try {
      const [settingsRes, infoRes, supabaseStatus] = await Promise.all([
        API.settings.getSettings(),
        API.settings.getSystemInfo(),
        API.settings.getSupabaseStatus()
      ]);

      this.renderThresholds(settingsRes.settings?.thresholds);
      this.renderSystemInfo(infoRes.system);
      this.renderSupabaseStatus(supabaseStatus);
    } catch (err) {
      console.error('Error loading settings:', err);
      window.app.showToast('Failed to load system settings', 'error');
    }
  },

  renderThresholds(thresholds) {
    if (!thresholds) return;
    const phMin = document.getElementById('thresh-ph-min-ideal');
    const phMax = document.getElementById('thresh-ph-max-ideal');
    if (phMin) phMin.value = thresholds.ph?.minIdeal ?? 6.5;
    if (phMax) phMax.value = thresholds.ph?.maxIdeal ?? 8.5;

    const tdsIdeal = document.getElementById('thresh-tds-ideal');
    const tdsMax = document.getElementById('thresh-tds-max');
    if (tdsIdeal) tdsIdeal.value = thresholds.tds?.idealMax ?? 300;
    if (tdsMax) tdsMax.value = thresholds.tds?.acceptableMax ?? 600;

    const turbIdeal = document.getElementById('thresh-turb-ideal');
    const turbMax = document.getElementById('thresh-turb-max');
    if (turbIdeal) turbIdeal.value = thresholds.turbidity?.idealMax ?? 1.0;
    if (turbMax) turbMax.value = thresholds.turbidity?.acceptableMax ?? 4.0;

    const tempMin = document.getElementById('thresh-temp-min');
    const tempMax = document.getElementById('thresh-temp-max');
    if (tempMin) tempMin.value = thresholds.temperature?.minIdeal ?? 18.0;
    if (tempMax) tempMax.value = thresholds.temperature?.maxIdeal ?? 26.0;
  },

  renderSupabaseStatus(statusData) {
    const badgeEl = document.getElementById('supabase-status-badge');
    const msgEl = document.getElementById('supabase-status-message');
    const syncBtn = document.getElementById('btn-sync-supabase');

    if (!badgeEl) return;

    if (statusData.configured && statusData.connection?.connected) {
      badgeEl.className = 'badge badge-good';
      badgeEl.textContent = '🟢 Connected to Supabase';
      if (msgEl) msgEl.textContent = statusData.connection.message || 'Connected to cloud PostgreSQL database.';
      if (syncBtn) syncBtn.disabled = false;
    } else if (statusData.configured) {
      badgeEl.className = 'badge badge-moderate';
      badgeEl.textContent = '🟡 Connection Warning';
      if (msgEl) msgEl.textContent = statusData.connection?.message || 'Configured, but table verification needed.';
      if (syncBtn) syncBtn.disabled = false;
    } else {
      badgeEl.className = 'badge badge-cyan';
      badgeEl.textContent = '🔵 Local SQLite Active';
      if (msgEl) msgEl.textContent = 'Running in embedded local mode. Enter your Supabase project credentials to connect to Cloud PostgreSQL.';
      if (syncBtn) syncBtn.disabled = true;
    }
  },

  async handleSaveSupabaseConfig(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-save-supabase');
    const url = document.getElementById('supabase-input-url').value.trim();
    const key = document.getElementById('supabase-input-key').value.trim();

    if (!url || !key) {
      window.app.showToast('Please enter both Supabase Project URL and API Key.', 'error');
      return;
    }

    try {
      if (btn) { btn.disabled = true; btn.textContent = 'Testing & Connecting...'; }
      const res = await API.settings.saveSupabaseConfig(url, key);
      window.app.showToast(res.message || 'Connected to Supabase!', 'success');
      this.load();
      window.DashboardView.load();
      window.SamplesView.load();
    } catch (err) {
      window.app.showToast(err.message || 'Supabase connection failed', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Test & Connect to Supabase'; }
    }
  },

  async handleSyncToSupabase() {
    const btn = document.getElementById('btn-sync-supabase');
    try {
      if (btn) { btn.disabled = true; btn.textContent = 'Migrating...'; }
      const res = await API.settings.syncToSupabase();
      window.app.showToast(res.message || 'Data successfully migrated to Supabase!', 'success');
      this.load();
    } catch (err) {
      window.app.showToast(err.message || 'Migration to Supabase failed', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Migrate Local Samples to Supabase'; }
    }
  },

  async handleViewSqlSchema() {
    try {
      const res = await API.settings.getSupabaseSchema();
      const codeEl = document.getElementById('supabase-sql-code');
      if (codeEl) codeEl.textContent = res.sql;
      ModalManager.open('supabase-schema-modal');
    } catch (err) {
      window.app.showToast('Failed to load SQL schema', 'error');
    }
  },

  handleCopySqlSchema() {
    const codeEl = document.getElementById('supabase-sql-code');
    if (!codeEl) return;
    navigator.clipboard.writeText(codeEl.textContent).then(() => {
      window.app.showToast('Supabase SQL Schema copied to clipboard!', 'success');
    }).catch(() => {
      window.app.showToast('Please select and copy the SQL code manually.', 'info');
    });
  },

  async handleSaveThresholds(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-save-thresholds');

    const thresholds = {
      ph: {
        minIdeal: parseFloat(document.getElementById('thresh-ph-min-ideal').value),
        maxIdeal: parseFloat(document.getElementById('thresh-ph-max-ideal').value),
        minAcceptable: 6.0,
        maxAcceptable: 9.0,
        unit: 'pH'
      },
      tds: {
        idealMax: parseFloat(document.getElementById('thresh-tds-ideal').value),
        acceptableMax: parseFloat(document.getElementById('thresh-tds-max').value),
        unit: 'mg/L'
      },
      turbidity: {
        idealMax: parseFloat(document.getElementById('thresh-turb-ideal').value),
        acceptableMax: parseFloat(document.getElementById('thresh-turb-max').value),
        unit: 'NTU'
      },
      temperature: {
        minIdeal: parseFloat(document.getElementById('thresh-temp-min').value),
        maxIdeal: parseFloat(document.getElementById('thresh-temp-max').value),
        minAcceptable: 14.0,
        maxAcceptable: 30.0,
        unit: '°C'
      }
    };

    try {
      if (btn) { btn.disabled = true; btn.textContent = 'Saving & Re-evaluating...'; }
      const res = await API.settings.updateThresholds(thresholds);
      window.app.showToast(res.message || 'Thresholds updated successfully!', 'success');
      window.DashboardView.load();
      window.SamplesView.load();
    } catch (err) {
      window.app.showToast(err.message || 'Failed to update thresholds', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Save Threshold Settings'; }
    }
  },

  renderSystemInfo(info) {
    if (!info) return;
    const engineEl = document.getElementById('sys-engine');
    const storageEl = document.getElementById('sys-storage');
    const recordsEl = document.getElementById('sys-records');
    const alertsEl = document.getElementById('sys-alerts');
    const statusEl = document.getElementById('sys-status');

    if (engineEl) engineEl.textContent = info.engine;
    if (storageEl) storageEl.textContent = info.storage;
    if (recordsEl) recordsEl.textContent = `${info.totalSamples} Water Samples`;
    if (alertsEl) alertsEl.textContent = `${info.totalAlerts} Alert Logs`;
    if (statusEl) statusEl.textContent = info.status;
  },

  async handleResetDatabase() {
    if (!confirm('Are you sure you want to reset the database to baseline sample records? All custom changes will be reset.')) {
      return;
    }

    try {
      const res = await API.settings.resetDatabase();
      window.app.showToast(res.message || 'Database reset successfully.', 'success');
      this.load();
      window.DashboardView.load();
      window.SamplesView.load();
    } catch (err) {
      window.app.showToast('Failed to reset database', 'error');
    }
  }
};

window.SettingsView = SettingsView;
