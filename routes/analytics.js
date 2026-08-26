/**
 * Analytics and Summary API Routes (Unified Database Adapter)
 */

const express = require('express');
const router = express.Router();
const dbAdapter = require('../db/dbAdapter');

// Overall Analytics KPI & Current Parameters Summary
router.get('/overview', async (req, res) => {
  try {
    const overview = await dbAdapter.getOverview();
    res.json({
      success: true,
      ...overview
    });
  } catch (err) {
    console.error('Analytics overview error:', err);
    res.status(500).json({ error: 'Failed to compute analytics overview' });
  }
});

// Time Series Trends for Charts
router.get('/trends', async (req, res) => {
  try {
    const { location, limit = 20 } = req.query;
    const data = await dbAdapter.getTrends(location, limit);
    res.json({
      success: true,
      data
    });
  } catch (err) {
    console.error('Trends error:', err);
    res.status(500).json({ error: 'Failed to fetch trends data' });
  }
});

// Location comparison stats
router.get('/locations', async (req, res) => {
  try {
    const locations = await dbAdapter.getLocationStats();
    res.json({ success: true, locations });
  } catch (err) {
    res.status(500).json({ error: 'Failed to compute location statistics' });
  }
});

module.exports = router;
