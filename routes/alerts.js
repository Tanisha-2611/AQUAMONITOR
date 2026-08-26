/**
 * Alerts API Routes (Unified Database Adapter)
 */

const express = require('express');
const router = express.Router();
const dbAdapter = require('../db/dbAdapter');

// GET Alerts with Filtering
router.get('/', async (req, res) => {
  try {
    const { status = 'ALL', severity = 'ALL' } = req.query;
    const result = await dbAdapter.getAlerts({ status, severity });
    res.json({
      success: true,
      ...result
    });
  } catch (err) {
    console.error('Error fetching alerts:', err);
    res.status(500).json({ error: 'Failed to retrieve water quality alerts' });
  }
});

// RESOLVE an Alert
router.put('/:id/resolve', async (req, res) => {
  try {
    const alertId = parseInt(req.params.id, 10);
    const resolvedBy = req.body.resolved_by || 'Environmental Officer';

    const alert = await dbAdapter.resolveAlert(alertId, resolvedBy);

    res.json({
      success: true,
      message: `Alert for ${alert.parameter} on sample ${alert.sample_id} marked as resolved.`,
      alert
    });
  } catch (err) {
    console.error('Error resolving alert:', err);
    res.status(500).json({ error: 'Failed to resolve alert' });
  }
});

module.exports = router;
