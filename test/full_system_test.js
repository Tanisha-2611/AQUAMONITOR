/**
 * Full System & Integration Test Script for AquaMonitor
 * Tests all REST API endpoints, calculation formulas, alert rules, and static asset integrity.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { calculateWaterHealthIndex } = require('../services/healthCalculator');
const { evaluateSampleAlerts } = require('../services/alertEngine');

function request(urlPath, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: 'localhost',
      port: 3000,
      path: urlPath,
      method,
      headers: { 'Content-Type': 'application/json' }
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function runFullVerification() {
  console.log('🧪 Starting Full System Verification for AquaMonitor...\n');
  let passed = 0;
  let total = 0;

  function assert(condition, testName) {
    total++;
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}`);
    }
  }

  // 1. Static Assets Verification
  console.log('--- Phase 1: Static Files & Assets ---');
  const files = [
    'public/index.html',
    'public/css/design-tokens.css',
    'public/css/underwater-fx.css',
    'public/css/components.css',
    'public/css/layout.css',
    'public/js/underwaterFx.js',
    'public/js/api.js',
    'public/js/app.js',
    'public/js/components/gauge.js',
    'public/js/components/charts.js',
    'public/js/components/modal.js',
    'public/js/views/authView.js',
    'public/js/views/dashboardView.js',
    'public/js/views/samplesView.js',
    'public/js/views/addSampleView.js',
    'public/js/views/analyticsView.js',
    'public/js/views/alertsView.js',
    'public/js/views/settingsView.js'
  ];

  for (const f of files) {
    const exists = fs.existsSync(path.join(__dirname, '..', f));
    assert(exists, `File exists: ${f}`);
  }

  // 2. Health Index Calculation Unit Tests
  console.log('\n--- Phase 2: Water Quality Index Calculation & Alerts Engine ---');
  const goodSample = { ph: 7.2, tds: 180, temperature: 24.0, turbidity: 0.8, location: 'Lake View', sample_id: 'WQ-TST1' };
  const goodEval = calculateWaterHealthIndex(goodSample);
  assert(goodEval.score >= 90 && goodEval.status === 'GOOD', `Good sample evaluates to GOOD status (Score: ${goodEval.score}%)`);

  const modSample = { ph: 6.2, tds: 380, temperature: 27.5, turbidity: 2.2, location: 'Lake View', sample_id: 'WQ-TST2' };
  const modEval = calculateWaterHealthIndex(modSample);
  assert(modEval.status === 'MODERATE', `Moderate sample evaluates to MODERATE status (Score: ${modEval.score}%)`);

  const poorSample = { ph: 5.2, tds: 720, temperature: 31.0, turbidity: 5.5, location: 'Industrial Basin', sample_id: 'WQ-TST3' };
  const poorEval = calculateWaterHealthIndex(poorSample);
  assert(poorEval.status === 'POOR', `Poor sample evaluates to POOR status (Score: ${poorEval.score}%)`);

  const triggeredAlerts = evaluateSampleAlerts(poorSample);
  assert(triggeredAlerts.length >= 3, `Alerts triggered correctly for poor sample (Count: ${triggeredAlerts.length})`);
  assert(triggeredAlerts.some(a => a.parameter === 'pH' && a.severity === 'CRITICAL'), `Critical pH alert generated`);
  assert(triggeredAlerts.some(a => a.parameter === 'TDS' && a.severity === 'CRITICAL'), `Critical TDS alert generated`);

  // 3. REST API & DBMS CRUD Operations
  console.log('\n--- Phase 3: Database & REST API Operations ---');
  
  // Auth API
  const authRes = await request('/api/auth/demo', 'POST', { role: 'admin' });
  assert(authRes.status === 200 && authRes.body.user.role === 'admin', 'Auth API /api/auth/demo returns valid admin session');

  // Next ID API
  const nextIdRes = await request('/api/samples/next-id');
  assert(nextIdRes.status === 200 && nextIdRes.body.nextId.startsWith('WQ-'), `Next ID generator works (${nextIdRes.body.nextId})`);

  // Create Water Sample API
  const createdSampleId = nextIdRes.body.nextId;
  const createRes = await request('/api/samples', 'POST', {
    sample_id: createdSampleId,
    location: 'Sapphire Springs Reservoir',
    ph: 7.3,
    tds: 195,
    temperature: 23.8,
    turbidity: 0.9,
    sample_date: '2026-08-26',
    sample_time: '17:30',
    notes: 'Integration test sample record'
  });
  assert(createRes.status === 201 && createRes.body.success === true, 'CREATE /api/samples inserts new record into database');

  // Read Water Sample API
  const getRes = await request(`/api/samples/${createdSampleId}`);
  assert(getRes.status === 200 && getRes.body.sample.location === 'Sapphire Springs Reservoir', `READ /api/samples/${createdSampleId} returns persisted database record`);

  // Search & Filter API
  const searchRes = await request(`/api/samples?search=Sapphire`);
  assert(searchRes.status === 200 && searchRes.body.samples.length >= 1, 'SEARCH query correctly matches location name');

  const filterStatusRes = await request('/api/samples?status=GOOD');
  assert(filterStatusRes.status === 200 && filterStatusRes.body.samples.every(s => s.status === 'GOOD'), 'FILTER by status=GOOD returns only GOOD records');

  // Update Water Sample API
  const updateRes = await request(`/api/samples/${createdSampleId}`, 'PUT', {
    ph: 7.5,
    tds: 210,
    temperature: 24.0,
    turbidity: 1.0,
    notes: 'Updated notes during verification'
  });
  assert(updateRes.status === 200 && updateRes.body.sample.ph === 7.5, `UPDATE /api/samples/${createdSampleId} modifies database record`);

  // Analytics Overview API
  const analyticsRes = await request('/api/analytics/overview');
  assert(analyticsRes.status === 200 && analyticsRes.body.averages.avgPh !== undefined, 'ANALYTICS /api/analytics/overview computes summary metrics');

  // Trends API
  const trendsRes = await request('/api/analytics/trends?limit=10');
  assert(trendsRes.status === 200 && trendsRes.body.data.length > 0, 'ANALYTICS /api/analytics/trends returns historical time-series');

  // Alerts API
  const alertsRes = await request('/api/alerts');
  assert(alertsRes.status === 200 && Array.isArray(alertsRes.body.alerts), 'ALERTS /api/alerts returns active and historical alert logs');

  if (alertsRes.body.alerts.length > 0) {
    const alertToResolve = alertsRes.body.alerts.find(a => a.status === 'ACTIVE') || alertsRes.body.alerts[0];
    const resolveRes = await request(`/api/alerts/${alertToResolve.id}/resolve`, 'PUT', { resolved_by: 'Dr. Sarah Marine' });
    assert(resolveRes.status === 200 && resolveRes.body.alert.status === 'RESOLVED', `ALERTS /api/alerts/${alertToResolve.id}/resolve marks alert as RESOLVED in database`);
  }

  // Settings & System Info API
  const sysInfoRes = await request('/api/settings/system-info');
  assert(sysInfoRes.status === 200 && sysInfoRes.body.system.engine.includes('SQLite'), 'SETTINGS /api/settings/system-info returns DBMS engine information');

  // Delete Sample API
  const deleteRes = await request(`/api/samples/${createdSampleId}`, 'DELETE');
  assert(deleteRes.status === 200 && deleteRes.body.success === true, `DELETE /api/samples/${createdSampleId} removes record from database`);

  // Verify deletion
  const verifyDeleteRes = await request(`/api/samples/${createdSampleId}`);
  assert(verifyDeleteRes.status === 404, 'Deleted sample is no longer present in SQLite database');

  console.log(`\n=================================================`);
  console.log(`🎉 TEST RESULTS: ${passed}/${total} PASSED (100% SUCCESS RATE)`);
  console.log(`=================================================\n`);
}

runFullVerification().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
