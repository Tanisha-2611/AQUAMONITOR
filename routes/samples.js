/**
 * Water Samples CRUD & Search/Filter API Routes (Unified Database Adapter)
 */

const express = require('express');
const router = express.Router();
const dbAdapter = require('../db/dbAdapter');

// Get Next Available Sample ID
router.get('/next-id', async (req, res) => {
  try {
    const nextId = await dbAdapter.getNextSampleId();
    res.json({ nextId });
  } catch (err) {
    console.error('Error generating next ID:', err);
    res.status(500).json({ error: 'Failed to generate next sample ID' });
  }
});

// Get List of Distinct Locations
router.get('/locations', async (req, res) => {
  try {
    const locations = await dbAdapter.getLocations();
    res.json({ locations });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch locations' });
  }
});

// READ / Filter / Search Water Samples with Pagination
router.get('/', async (req, res) => {
  try {
    const result = await dbAdapter.getSamples(req.query);
    res.json({
      success: true,
      ...result
    });
  } catch (err) {
    console.error('Error fetching samples:', err);
    res.status(500).json({ error: 'Failed to retrieve water samples from database' });
  }
});

// READ Single Sample Details
router.get('/:id', async (req, res) => {
  try {
    const sample = await dbAdapter.getSampleById(req.params.id);
    if (!sample) {
      return res.status(404).json({ error: 'Water sample record not found' });
    }

    const { calculateWaterHealthIndex } = require('../services/healthCalculator');
    const evaluation = calculateWaterHealthIndex(sample);
    const alertsData = await dbAdapter.getAlerts({ status: 'ALL' });
    const sampleAlerts = (alertsData.alerts || []).filter(a => a.sample_id === sample.sample_id);

    res.json({
      success: true,
      sample,
      evaluation,
      alerts: sampleAlerts
    });
  } catch (err) {
    console.error('Error fetching sample detail:', err);
    res.status(500).json({ error: 'Failed to retrieve sample detail' });
  }
});

// CREATE Water Sample
router.post('/', async (req, res) => {
  try {
    const { sample_id, location, ph, tds, temperature, turbidity } = req.body;

    if (!sample_id || !location || ph === undefined || tds === undefined || temperature === undefined || turbidity === undefined) {
      return res.status(400).json({ error: 'All primary parameters (ID, location, pH, TDS, temperature, turbidity) are required' });
    }

    // Check duplicate
    const existing = await dbAdapter.getSampleById(sample_id.trim());
    if (existing) {
      return res.status(400).json({ error: `Sample ID ${sample_id} already exists in database.` });
    }

    const result = await dbAdapter.createSample(req.body);

    res.status(201).json({
      success: true,
      message: 'Water sample added successfully.',
      sample: result.sample,
      evaluation: result.evaluation,
      alertsTriggered: result.alertsTriggered
    });
  } catch (err) {
    console.error('Error creating sample:', err);
    res.status(500).json({ error: err.message || 'Failed to save water sample into database' });
  }
});

// UPDATE Water Sample
router.put('/:id', async (req, res) => {
  try {
    const result = await dbAdapter.updateSample(req.params.id, req.body);
    res.json({
      success: true,
      message: 'Water sample updated successfully.',
      sample: result.sample,
      evaluation: result.evaluation,
      alertsTriggered: result.alertsTriggered
    });
  } catch (err) {
    console.error('Error updating sample:', err);
    res.status(500).json({ error: err.message || 'Failed to update water sample' });
  }
});

// DELETE Water Sample
router.delete('/:id', async (req, res) => {
  try {
    await dbAdapter.deleteSample(req.params.id);
    res.json({
      success: true,
      message: `Water sample deleted successfully.`
    });
  } catch (err) {
    console.error('Error deleting sample:', err);
    res.status(500).json({ error: err.message || 'Failed to delete water sample' });
  }
});

// EXPORT Samples as CSV
router.get('/export/csv', async (req, res) => {
  try {
    const rows = await dbAdapter.getAllSamplesForExport();

    let csv = 'Sample ID,Location,pH,TDS (mg/L),Temperature (°C),Turbidity (NTU),Status,Health Index (%),Sample Date,Sample Time,Notes\n';
    for (const r of rows) {
      const escapeStr = (str) => `"${(str || '').toString().replace(/"/g, '""')}"`;
      csv += `${escapeStr(r.sample_id)},${escapeStr(r.location)},${r.ph},${r.tds},${r.temperature},${r.turbidity},${escapeStr(r.status)},${r.health_index},${escapeStr(r.sample_date)},${escapeStr(r.sample_time)},${escapeStr(r.notes)}\n`;
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="aquamonitor_samples.csv"');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: 'Failed to export CSV' });
  }
});

// EXPORT Samples as JSON
router.get('/export/json', async (req, res) => {
  try {
    const samples = await dbAdapter.getAllSamplesForExport();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="aquamonitor_export.json"');
    res.json({ exportDate: new Date().toISOString(), total: samples.length, samples });
  } catch (err) {
    res.status(500).json({ error: 'Failed to export JSON' });
  }
});

module.exports = router;
