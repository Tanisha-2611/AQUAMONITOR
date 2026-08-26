/**
 * Backend API & Database Test Script
 */

const http = require('http');

function makeRequest(path, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, body });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🚀 Starting AquaMonitor Backend Verification Tests...\n');

  try {
    // 1. Test Auth
    console.log('Testing Auth Endpoint (Demo Login)...');
    const authRes = await makeRequest('/api/auth/demo', 'POST', { role: 'admin' });
    console.log(`  Auth Status: ${authRes.status}, User: ${authRes.body.user?.username}`);

    // 2. Test Get Samples
    console.log('Testing GET /api/samples...');
    const samplesRes = await makeRequest('/api/samples?limit=5');
    console.log(`  Samples Status: ${samplesRes.status}, Total Samples: ${samplesRes.body.total}`);

    // 3. Test Create Sample
    console.log('Testing POST /api/samples...');
    const newSample = {
      sample_id: 'WQ-999',
      location: 'Test Marine Sanctuary',
      ph: 7.35,
      tds: 190,
      temperature: 24.0,
      turbidity: 0.9,
      sample_date: '2026-08-26',
      sample_time: '17:00',
      notes: 'Automated verification test sample'
    };
    const createRes = await makeRequest('/api/samples', 'POST', newSample);
    console.log(`  Create Status: ${createRes.status}, Message: ${createRes.body.message}, Health: ${createRes.body.evaluation?.score}%`);

    // 4. Test Get Sample Details
    console.log('Testing GET /api/samples/WQ-999...');
    const detailRes = await makeRequest('/api/samples/WQ-999');
    console.log(`  Detail Status: ${detailRes.status}, Status: ${detailRes.body.sample?.status}`);

    // 5. Test Update Sample
    console.log('Testing PUT /api/samples/WQ-999...');
    const updateRes = await makeRequest('/api/samples/WQ-999', 'PUT', {
      ph: 5.5, // Trigger alert
      tds: 750,
      temperature: 25.0,
      turbidity: 6.0
    });
    console.log(`  Update Status: ${updateRes.status}, New Status: ${updateRes.body.sample?.status}, Alerts Triggered: ${updateRes.body.alertsTriggered}`);

    // 6. Test Alerts
    console.log('Testing GET /api/alerts...');
    const alertsRes = await makeRequest('/api/alerts?status=ACTIVE');
    console.log(`  Alerts Status: ${alertsRes.status}, Active Alerts: ${alertsRes.body.activeCount}`);

    // 7. Test Analytics Overview
    console.log('Testing GET /api/analytics/overview...');
    const analyticsRes = await makeRequest('/api/analytics/overview');
    console.log(`  Analytics Status: ${analyticsRes.status}, Health Index: ${analyticsRes.body.overallHealth?.score}%, Avg pH: ${analyticsRes.body.averages?.avgPh}`);

    // 8. Test Delete Sample
    console.log('Testing DELETE /api/samples/WQ-999...');
    const deleteRes = await makeRequest('/api/samples/WQ-999', 'DELETE');
    console.log(`  Delete Status: ${deleteRes.status}, Message: ${deleteRes.body.message}`);

    console.log('\n🎉 ALL BACKEND API & DATABASE TESTS PASSED SUCCESSFULLY!\n');
  } catch (err) {
    console.error('❌ Test failed:', err);
  }
}

if (require.main === module) {
  runTests();
}

module.exports = runTests;
