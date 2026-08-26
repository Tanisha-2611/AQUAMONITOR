/**
 * Settings & Supabase Management Routes
 */

const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const dbAdapter = require('../db/dbAdapter');
const supabaseManager = require('../db/supabase');
const sqliteDb = require('../db/database');
const { DEFAULT_THRESHOLDS, calculateWaterHealthIndex } = require('../services/healthCalculator');
const seedDatabase = require('../db/seed');

// Get All System Settings
router.get('/', async (req, res) => {
  try {
    await sqliteDb.ready();
    const rows = sqliteDb.prepare('SELECT key, value FROM system_settings').all();
    const settings = {};
    for (const r of rows) {
      try {
        settings[r.key] = JSON.parse(r.value);
      } catch (e) {
        settings[r.key] = r.value;
      }
    }
    
    if (!settings.thresholds) {
      settings.thresholds = DEFAULT_THRESHOLDS;
    }

    res.json({
      success: true,
      settings,
      supabaseConfigured: supabaseManager.isConfigured(),
      dbEngine: dbAdapter.getEngineName()
    });
  } catch (err) {
    console.error('Error fetching settings:', err);
    res.status(500).json({ error: 'Failed to retrieve system settings' });
  }
});

// Update Threshold Limits
router.put('/thresholds', async (req, res) => {
  try {
    const { thresholds } = req.body;
    if (!thresholds) {
      return res.status(400).json({ error: 'Threshold data is required' });
    }

    await sqliteDb.ready();
    sqliteDb.prepare(`
      INSERT INTO system_settings (key, value, updated_at) 
      VALUES ('thresholds', ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `).run(JSON.stringify(thresholds));

    // Recalculate samples
    const samples = sqliteDb.prepare('SELECT * FROM water_samples').all();
    for (const s of samples) {
      const evalResult = calculateWaterHealthIndex(s, thresholds);
      sqliteDb.prepare(`
        UPDATE water_samples 
        SET status = ?, health_index = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(evalResult.status, evalResult.score, s.id);
    }

    res.json({
      success: true,
      message: 'Water quality thresholds updated successfully.',
      thresholds
    });
  } catch (err) {
    console.error('Error updating thresholds:', err);
    res.status(500).json({ error: 'Failed to update threshold settings' });
  }
});

// Database Re-Seed / Reset
router.post('/reset', async (req, res) => {
  try {
    await seedDatabase();
    res.json({
      success: true,
      message: 'Database has been successfully reset to baseline water quality samples.'
    });
  } catch (err) {
    console.error('Error resetting database:', err);
    res.status(500).json({ error: 'Database reset failed' });
  }
});

// System Information
router.get('/system-info', async (req, res) => {
  try {
    const allSamples = await dbAdapter.getAllSamplesForExport();
    const alertsData = await dbAdapter.getAlerts({ status: 'ALL' });

    res.json({
      success: true,
      system: {
        application: 'AquaMonitor DBMS',
        version: '2.0.0 (Supabase Enabled)',
        engine: dbAdapter.getEngineName(),
        storage: dbAdapter.getStorageType(),
        status: 'Database Monitoring Active',
        supabaseConfigured: supabaseManager.isConfigured(),
        totalSamples: allSamples.length,
        totalAlerts: alertsData.totalCount,
        serverTime: new Date().toISOString()
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch system info' });
  }
});

// ============================================================================
// SUPABASE CLOUD MANAGEMENT ENDPOINTS
// ============================================================================

// Get Supabase Status & Test Connection
router.get('/supabase/status', async (req, res) => {
  try {
    const isConfigured = supabaseManager.isConfigured();
    let connectionTest = { connected: false, message: 'Supabase credentials not configured yet.' };

    if (isConfigured) {
      connectionTest = await supabaseManager.testConnection();
    }

    res.json({
      success: true,
      configured: isConfigured,
      supabaseUrl: supabaseManager.url ? `${supabaseManager.url.slice(0, 20)}...` : '',
      connection: connectionTest
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update Supabase Credentials
router.post('/supabase/config', async (req, res) => {
  try {
    const { url, key } = req.body;
    if (!url || !key) {
      return res.status(400).json({ error: 'Both Supabase Project URL and API Key are required.' });
    }

    const testResult = await supabaseManager.testConnection(url, key);
    if (!testResult.connected) {
      return res.status(400).json({
        error: testResult.message || 'Could not connect to Supabase with provided credentials.',
        details: testResult
      });
    }

    supabaseManager.updateConfig(url, key);

    res.json({
      success: true,
      message: 'Supabase credentials verified and saved successfully! AquaMonitor is now connected to your Supabase Cloud PostgreSQL database.',
      needsSchema: testResult.needsSchema
    });
  } catch (err) {
    console.error('Error configuring Supabase:', err);
    res.status(500).json({ error: 'Failed to save Supabase credentials' });
  }
});

// Sync / Migrate Local Data to Supabase
router.post('/supabase/sync', async (req, res) => {
  try {
    const result = await dbAdapter.syncLocalToSupabase();
    res.json({
      success: true,
      message: `Successfully migrated ${result.syncedSamples} water samples and ${result.syncedAlerts} alerts to Supabase PostgreSQL!`,
      ...result
    });
  } catch (err) {
    console.error('Error migrating to Supabase:', err);
    res.status(500).json({ error: err.message || 'Failed to migrate data to Supabase' });
  }
});

// Get Supabase SQL Migration Schema
router.get('/supabase/schema', (req, res) => {
  try {
    const schemaPath = path.join(__dirname, '..', 'db', 'supabase_schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');
    res.json({ success: true, sql });
  } catch (err) {
    res.status(500).json({ error: 'Failed to read SQL schema file' });
  }
});

module.exports = router;
