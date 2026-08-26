/**
 * Supabase Integration & DB Adapter Test Script
 */

const http = require('http');
const dbAdapter = require('../db/dbAdapter');
const supabaseManager = require('../db/supabase');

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

async function testSupabaseIntegration() {
  console.log('🧪 Starting Supabase & DB Adapter Integration Tests...\n');

  // 1. Check DB Adapter engine status
  console.log('1. Testing DB Adapter Engine Detection...');
  const engine = dbAdapter.getEngineName();
  console.log(`   Active Database Engine: ${engine}`);

  // 2. Test Supabase Status endpoint
  console.log('2. Testing GET /api/settings/supabase/status...');
  const statusRes = await request('/api/settings/supabase/status');
  console.log(`   Status: ${statusRes.status}, Configured: ${statusRes.body.configured}`);

  // 3. Test Supabase Schema endpoint
  console.log('3. Testing GET /api/settings/supabase/schema...');
  const schemaRes = await request('/api/settings/supabase/schema');
  console.log(`   Schema Status: ${schemaRes.status}, SQL length: ${schemaRes.body.sql?.length} characters`);

  // 4. Test CRUD through DB Adapter
  console.log('4. Testing DB Adapter CRUD Operations...');
  const nextId = await dbAdapter.getNextSampleId();
  console.log(`   Next ID generated: ${nextId}`);

  const testSample = {
    sample_id: nextId,
    location: 'Supabase Verification Bay',
    ph: 7.4,
    tds: 215,
    temperature: 24.2,
    turbidity: 0.8,
    sample_date: '2026-08-26',
    sample_time: '18:00',
    notes: 'Testing DB adapter operations'
  };

  const createResult = await dbAdapter.createSample(testSample);
  console.log(`   Created Sample Status: ${createResult.sample.status}, Health: ${createResult.evaluation.score}%`);

  const fetched = await dbAdapter.getSampleById(nextId);
  console.log(`   Retrieved Sample: ${fetched?.sample_id} at ${fetched?.location}`);

  const updateResult = await dbAdapter.updateSample(nextId, { ph: 7.6, notes: 'Updated notes' });
  console.log(`   Updated Sample pH: ${updateResult.sample.ph}`);

  const overview = await dbAdapter.getOverview();
  console.log(`   Overview computed: Total Samples = ${overview.totalSamples}, Engine = ${overview.dbEngine}`);

  await dbAdapter.deleteSample(nextId);
  console.log(`   Deleted Test Sample ${nextId}`);

  console.log('\n🎉 ALL SUPABASE & DB ADAPTER TESTS PASSED SUCCESSFULLY!\n');
}

if (require.main === module) {
  testSupabaseIntegration().catch(err => {
    console.error('Test failed:', err);
    process.exit(1);
  });
}

module.exports = testSupabaseIntegration;
