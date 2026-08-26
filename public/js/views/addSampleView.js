/**
 * Add / Edit Sample Form Controller
 * Real-time health calculation preview & DBMS CRUD submission
 */

const AddSampleView = {
  isEditing: false,
  editingId: null,

  init() {
    const form = document.getElementById('sample-form');
    if (form) {
      form.addEventListener('submit', (e) => this.handleSubmit(e));
    }

    // Real-time calculation preview listeners
    const inputs = ['sample-form-ph', 'sample-form-tds', 'sample-form-temp', 'sample-form-turb'];
    inputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => this.updateLivePreview());
      }
    });
  },

  async openAddModal() {
    this.isEditing = false;
    this.editingId = null;

    const titleEl = document.getElementById('sample-form-modal-title');
    const submitBtn = document.getElementById('sample-form-submit-btn');
    const idInput = document.getElementById('sample-form-id');
    const dateInput = document.getElementById('sample-form-date');
    const timeInput = document.getElementById('sample-form-time');

    if (titleEl) titleEl.textContent = 'Add Water Sample';
    if (submitBtn) submitBtn.textContent = 'Save Water Sample';
    if (idInput) idInput.readOnly = false;

    // Reset Form
    document.getElementById('sample-form')?.reset();

    // Auto-fill sequential ID and current date/time
    try {
      const res = await API.samples.getNextId();
      if (idInput) idInput.value = res.nextId || 'WQ-001';
    } catch (e) {
      if (idInput) idInput.value = 'WQ-001';
    }

    const now = new Date();
    if (dateInput) dateInput.value = now.toISOString().split('T')[0];
    if (timeInput) timeInput.value = now.toTimeString().slice(0, 5);

    // Set default standard values for fast testing
    document.getElementById('sample-form-location').value = 'Lake View Reservoir';
    document.getElementById('sample-form-ph').value = '7.2';
    document.getElementById('sample-form-tds').value = '185';
    document.getElementById('sample-form-temp').value = '24.5';
    document.getElementById('sample-form-turb').value = '1.2';
    document.getElementById('sample-form-notes').value = 'Routine manual quality sample test.';

    this.updateLivePreview();
    ModalManager.open('sample-form-modal');
  },

  async openEditModal(sampleId) {
    try {
      const res = await API.samples.getById(sampleId);
      const s = res.sample;

      this.isEditing = true;
      this.editingId = s.id;

      const titleEl = document.getElementById('sample-form-modal-title');
      const submitBtn = document.getElementById('sample-form-submit-btn');
      const idInput = document.getElementById('sample-form-id');

      if (titleEl) titleEl.textContent = `Edit Water Sample ${s.sample_id}`;
      if (submitBtn) submitBtn.textContent = 'Update Water Sample';
      if (idInput) {
        idInput.value = s.sample_id;
        idInput.readOnly = true;
      }

      document.getElementById('sample-form-location').value = s.location;
      document.getElementById('sample-form-ph').value = s.ph;
      document.getElementById('sample-form-tds').value = s.tds;
      document.getElementById('sample-form-temp').value = s.temperature;
      document.getElementById('sample-form-turb').value = s.turbidity;
      document.getElementById('sample-form-date').value = s.sample_date;
      document.getElementById('sample-form-time').value = s.sample_time || '';
      document.getElementById('sample-form-notes').value = s.notes || '';

      this.updateLivePreview();
      ModalManager.open('sample-form-modal');
    } catch (err) {
      console.error('Error opening edit modal:', err);
      window.app.showToast('Failed to load sample for editing', 'error');
    }
  },

  updateLivePreview() {
    const ph = parseFloat(document.getElementById('sample-form-ph')?.value) || 7.0;
    const tds = parseFloat(document.getElementById('sample-form-tds')?.value) || 200;
    const temp = parseFloat(document.getElementById('sample-form-temp')?.value) || 24;
    const turb = parseFloat(document.getElementById('sample-form-turb')?.value) || 1.0;

    // Fast client-side health calculation matching backend formula
    let phScore = (ph >= 6.5 && ph <= 8.5) ? 100 : (ph >= 6.0 && ph <= 9.0 ? 70 : 30);
    let tdsScore = tds <= 300 ? 100 : (tds <= 600 ? 72 : (tds <= 1000 ? 40 : 15));
    let turbScore = turb <= 1.0 ? 100 : (turb <= 4.0 ? 70 : 30);
    let tempScore = (temp >= 18 && temp <= 26) ? 100 : (temp >= 14 && temp <= 30 ? 75 : 35);

    const weightedScore = Math.round((phScore * 0.30) + (tdsScore * 0.25) + (turbScore * 0.25) + (tempScore * 0.20));
    
    let status = 'GOOD';
    let badgeClass = 'badge-good';
    if (weightedScore < 65 || phScore < 50 || tdsScore < 50 || turbScore < 50) {
      status = 'POOR';
      badgeClass = 'badge-poor';
    } else if (weightedScore < 85 || phScore < 80 || tdsScore < 80 || turbScore < 80 || tempScore < 80) {
      status = 'MODERATE';
      badgeClass = 'badge-moderate';
    }

    const previewScoreEl = document.getElementById('preview-health-score');
    const previewStatusEl = document.getElementById('preview-health-status');

    if (previewScoreEl) previewScoreEl.textContent = `${weightedScore}%`;
    if (previewStatusEl) {
      previewStatusEl.className = `badge ${badgeClass}`;
      previewStatusEl.textContent = status;
    }
  },

  async handleSubmit(e) {
    e.preventDefault();
    const submitBtn = document.getElementById('sample-form-submit-btn');

    const sampleId = document.getElementById('sample-form-id').value.trim();
    const location = document.getElementById('sample-form-location').value.trim();
    const ph = parseFloat(document.getElementById('sample-form-ph').value);
    const tds = parseFloat(document.getElementById('sample-form-tds').value);
    const temperature = parseFloat(document.getElementById('sample-form-temp').value);
    const turbidity = parseFloat(document.getElementById('sample-form-turb').value);
    const sample_date = document.getElementById('sample-form-date').value;
    const sample_time = document.getElementById('sample-form-time').value;
    const notes = document.getElementById('sample-form-notes').value.trim();

    if (!sampleId || !location || isNaN(ph) || isNaN(tds) || isNaN(temperature) || isNaN(turbidity)) {
      window.app.showToast('Please fill in all required water parameter fields.', 'error');
      return;
    }

    const payload = {
      sample_id: sampleId,
      location,
      ph,
      tds,
      temperature,
      turbidity,
      sample_date,
      sample_time,
      notes
    };

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving to Database...';

      let res;
      if (this.isEditing) {
        res = await API.samples.update(this.editingId, payload);
      } else {
        res = await API.samples.create(payload);
      }

      ModalManager.close();
      window.app.showToast(res.message || 'Water sample added successfully.', 'success');

      // Refresh all active views
      window.DashboardView.load();
      window.SamplesView.load();
      if (window.AnalyticsView) window.AnalyticsView.load();
      if (window.AlertsView) window.AlertsView.load();
    } catch (err) {
      console.error('Error saving sample:', err);
      window.app.showToast(err.message || 'Failed to save water sample into database.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = this.isEditing ? 'Update Water Sample' : 'Save Water Sample';
    }
  }
};

window.AddSampleView = AddSampleView;
