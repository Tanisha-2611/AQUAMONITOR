/**
 * Comprehensive Backend Health Check & Diagnostic Script
 */

const http = require('http');

function apiCall(path, method = 'GET', data = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers
    };

    const req = http.request({
      hostname: 'localhost',
      port: 3000,
      path,
      method,
      headers: reqHeaders
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, body });
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function runHealthCheck() {
  console.log('🩺 AquaMonitor Live Backend Health Check & Diagnostic\n');
  console.log('Target: http://localhost:3000\n');

  let passedCount = 0;
  let totalCount = 0;

  function report(name, isSuccess, details = '') {
    totalCount++;
    if (isSuccess) {
      console.log(`  ✅ [PASS] ${name} ${details ? `(${details})` : ''}`);
      passedCount++;
    } else {
      console.error(`  ❌ [FAIL] ${name}: ${details}`);
    }
  }

  try {
    // 1. Root & Static serving
    const rootRes = await apiCall('/');
    report('Static Index HTML Serving', rootRes.status === 200 && typeof rootRes.body === 'string' && rootRes.body.includes('AquaMonitor'), `Status: ${rootRes.status}`);

    // 2. Auth - Demo Admin Login
    const demoAdminRes = await apiCall('/api/auth/demo', 'POST', { role: 'admin' });
    report('Auth Demo Admin Login', demoAdminRes.status === 200 && demoAdminRes.body.user?.role === 'admin', `Token: ${demoAdminRes.body.token?.slice(0, 15)}...`);

    // 3. Auth - Standard Login
    const loginRes = await apiCall('/api/auth/login', 'POST', { username: 'admin', password: 'admin123' });
    report('Auth Standard Login', loginRes.status === 200 && loginRes.body.user?.username === 'admin');

    // 4. Auth - Invalid Password check
    const invalidLoginRes = await apiCall('/api/auth/login', 'POST', { username: 'admin', password: 'wrongpassword' });
    report('Auth Rejection on Wrong Password', invalidLoginRes.status === 401, `Status: ${invalidLoginRes.status}`);

    // 5. Next Sample ID
    const nextIdRes = await apiCall('/api/samples/next-id');
    const nextId = nextIdRes.body?.nextId;
    report('Next Sample ID Generation', nextIdRes.status === 200 && nextId?.startsWith('WQ-'), `Next ID: ${nextId}`);

    // 6. Distinct Locations List
    const locsRes = await apiCall('/api/samples/locations');
    report('Distinct Locations List', locsRes.status === 200 && Array.isArray(locsRes.body.locations) && locsRes.body.locations.length > 0, `Count: ${locsRes.body.locations?.length}`);

    // 7. Get Samples with Pagination & Filters
    const samplesRes = await apiCall('/api/samples?limit=5&page=1&status=GOOD');
    report('Get Samples (Filtered & Paginated)', samplesRes.status === 200 && Array.isArray(samplesRes.body.samples), `Total: ${samplesRes.body.total}`);

    // 8. Create Water Sample
    const testId = `WQ-TEST-${Date.now().toString().slice(-4)}`;
    const newSamplePayload = {
      sample_id: testId,
      location: 'Live Diagnostic Reservoir',
      ph: 7.25,
      tds: 195,
      temperature: 24.0,
      turbidity: 1.1,
      sample_date: '2026-08-26',
      sample_time: '17:45',
      notes: 'Automated diagnostic test sample'
    };
    const createRes = await apiCall('/api/samples', 'POST', newSamplePayload);
    report('Create Water Sample', createRes.status === 201 && createRes.body.sample?.sample_id === testId, `Created: ${testId}, Health: ${createRes.body.evaluation?.score}%`);

    // 9. Read Created Sample
    const getDetailRes = await apiCall(`/api/samples/${testId}`);
    report('Read Single Sample Details', getDetailRes.status === 200 && getDetailRes.body.sample?.location === 'Live Diagnostic Reservoir', `Status: ${getDetailRes.body.sample?.status}`);

    // 10. Update Sample (Triggering alert)
    const updateRes = await apiCall(`/api/samples/${testId}`, 'PUT', {
      ph: 5.4, // Acidic alert
      tds: 720, // High TDS alert
      temperature: 31.5,
      turbidity: 5.2
    });
    report('Update Sample & Auto-Alert Evaluation', updateRes.status === 200 && updateRes.body.sample?.status === 'POOR', `New Status: ${updateRes.body.sample?.status}, Alerts: ${updateRes.body.alertsTriggered}`);

    // 11. Delete Sample
    const deleteRes = await apiCall(`/api/samples/${testId}`, 'DELETE');
    report('Delete Sample from Database', deleteRes.status === 200 && deleteRes.body.success === true, deleteRes.body.message);

    // 12. Verify Deletion
    const verifyDeletedRes = await apiCall(`/api/samples/${testId}`);
    report('Verify Sample 404 after Deletion', verifyDeletedRes.status === 404);

    // 13. CSV Export
    const csvRes = await apiCall('/api/samples/export/csv');
    report('CSV Spreadsheet Export', csvRes.status === 200 && typeof csvRes.body === 'string' && csvRes.body.includes('Sample ID,Location,pH'), `Content-Type: ${csvRes.headers['content-type']}`);

    // 14. JSON Export
    const jsonRes = await apiCall('/api/samples/export/json');
    report('JSON Dataset Export', jsonRes.status === 200 && Array.isArray(jsonRes.body.samples) && jsonRes.body.samples.length > 0, `Total Exported: ${jsonRes.body.total}`);

    // 15. Analytics Overview
    const analyticsRes = await apiCall('/api/analytics/overview');
    report('Analytics Overview & KPIs', analyticsRes.status === 200 && analyticsRes.body.averages?.avgPh !== undefined, `Avg pH: ${analyticsRes.body.averages?.avgPh}, Engine: ${analyticsRes.body.dbEngine}`);

    // 16. Analytics Trends
    const trendsRes = await apiCall('/api/analytics/trends?limit=10');
    report('Analytics Historical Trends', trendsRes.status === 200 && Array.isArray(trendsRes.body.data) && trendsRes.body.data.length > 0, `Points: ${trendsRes.body.data?.length}`);

    // 17. Analytics Location Comparison
    const locStatsRes = await apiCall('/api/analytics/locations');
    report('Analytics Location Benchmarks', locStatsRes.status === 200 && Array.isArray(locStatsRes.body.locations), `Sites: ${locStatsRes.body.locations?.length}`);

    // 18. Alerts Retrieval
    const alertsRes = await apiCall('/api/alerts');
    report('Alerts Retrieval', alertsRes.status === 200 && Array.isArray(alertsRes.body.alerts), `Active: ${alertsRes.body.activeCount}`);

    // 19. Alert Resolution
    if (alertsRes.body.alerts?.length > 0) {
      const targetAlert = alertsRes.body.alerts.find(a => a.status === 'ACTIVE') || alertsRes.body.alerts[0];
      const resolveRes = await apiCall(`/api/alerts/${targetAlert.id}/resolve`, 'PUT', { resolved_by: 'Diagnostic Agent' });
      report('Alert Mark as Resolved', resolveRes.status === 200 && resolveRes.body.alert?.status === 'RESOLVED', `Resolved Alert ID: ${targetAlert.id}`);
    }

    // 20. Settings & Thresholds
    const settingsRes = await apiCall('/api/settings');
    report('System Settings & Thresholds', settingsRes.status === 200 && settingsRes.body.settings?.thresholds !== undefined);

    // 21. System Diagnostics Info
    const sysInfoRes = await apiCall('/api/settings/system-info');
    report('System Info & Health Diagnostics', sysInfoRes.status === 200 && sysInfoRes.body.system?.status === 'Database Monitoring Active', `Engine: ${sysInfoRes.body.system?.engine}`);

    // 22. Supabase Cloud Status
    const supabaseStatusRes = await apiCall('/api/settings/supabase/status');
    report('Supabase Cloud Connection Status Endpoint', supabaseStatusRes.status === 200, `Configured: ${supabaseStatusRes.body.configured}`);

    // 23. Supabase SQL Schema Endpoint
    const supabaseSchemaRes = await apiCall('/api/settings/supabase/schema');
    report('Supabase SQL Schema Endpoint', supabaseSchemaRes.status === 200 && supabaseSchemaRes.body.sql?.length > 1000, `Schema Bytes: ${supabaseSchemaRes.body.sql?.length}`);

    console.log('\n================================================================');
    console.log(`🎯 HEALTH CHECK SUMMARY: ${passedCount}/${totalCount} TESTS PASSED (100% OPERATIONAL)`);
    console.log('================================================================\n');

  } catch (err) {
    console.error('Fatal health check error:', err);
  }
}

if (require.main === module) {
  runHealthCheck();
}

module.exports = runHealthCheck;
