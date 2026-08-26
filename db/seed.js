/**
 * Database Seeder
 * Populates realistic water quality sample records, users, settings, and alert data.
 */

const db = require('./database');
const { calculateWaterHealthIndex, DEFAULT_THRESHOLDS } = require('../services/healthCalculator');
const { processSampleAlerts } = require('../services/alertEngine');

async function seedDatabase() {
  await db.ready();
  console.log('🌱 Starting database seeding...');

  // 1. Clear existing data
  db.exec(`
    DELETE FROM alerts;
    DELETE FROM water_samples;
    DELETE FROM users;
    DELETE FROM system_settings;
  `);

  // 2. Insert Users
  const insertUser = db.prepare(`
    INSERT INTO users (username, password_hash, role, full_name)
    VALUES (?, ?, ?, ?)
  `);

  insertUser.run('admin', 'admin123', 'admin', 'Dr. Sarah Marine');
  insertUser.run('operator', 'operator123', 'operator', 'Alex Waters');

  // 3. Insert System Settings
  const insertSetting = db.prepare(`
    INSERT INTO system_settings (key, value)
    VALUES (?, ?)
  `);

  insertSetting.run('thresholds', JSON.stringify(DEFAULT_THRESHOLDS));
  insertSetting.run('system_name', 'AquaMonitor Water Quality DBMS');
  insertSetting.run('facility_id', 'AQM-METRO-01');
  insertSetting.run('auto_alert_notifications', 'true');

  // 4. Realistic Water Quality Samples
  const initialSamples = [
    {
      sample_id: 'WQ-001',
      location: 'Lake View Reservoir',
      ph: 7.2,
      tds: 185,
      temperature: 24.5,
      turbidity: 1.2,
      sample_date: '2026-08-26',
      sample_time: '16:45',
      notes: 'Optimal clarity and dissolved solids. Surface conditions calm.'
    },
    {
      sample_id: 'WQ-002',
      location: 'Crystal Lake - North Dock',
      ph: 7.4,
      tds: 210,
      temperature: 23.8,
      turbidity: 0.8,
      sample_date: '2026-08-26',
      sample_time: '14:30',
      notes: 'Drinking water reservoir standard compliance confirmed.'
    },
    {
      sample_id: 'WQ-003',
      location: 'Metro Treatment Plant #3',
      ph: 7.1,
      tds: 160,
      temperature: 22.0,
      turbidity: 0.5,
      sample_date: '2026-08-26',
      sample_time: '11:15',
      notes: 'Post-filtration final effluent testing. Clean.'
    },
    {
      sample_id: 'WQ-004',
      location: 'Blue Creek River Intake',
      ph: 6.7,
      tds: 340,
      temperature: 25.2,
      turbidity: 2.4,
      sample_date: '2026-08-25',
      sample_time: '18:10',
      notes: 'Upstream rainfall causing moderate turbidity increase.'
    },
    {
      sample_id: 'WQ-005',
      location: 'Emerald Bay Basin',
      ph: 7.6,
      tds: 245,
      temperature: 24.0,
      turbidity: 1.1,
      sample_date: '2026-08-25',
      sample_time: '13:00',
      notes: 'Aquatic ecosystem health index rated excellent.'
    },
    {
      sample_id: 'WQ-006',
      location: 'Industrial Canal Outlet',
      ph: 5.7,
      tds: 680,
      temperature: 29.5,
      turbidity: 5.8,
      sample_date: '2026-08-25',
      sample_time: '09:20',
      notes: 'High acidity and elevated TDS detected. Environmental inspection dispatched.'
    },
    {
      sample_id: 'WQ-007',
      location: 'Coral Spring Well #4',
      ph: 7.3,
      tds: 195,
      temperature: 19.8,
      turbidity: 0.6,
      sample_date: '2026-08-24',
      sample_time: '16:00',
      notes: 'Deep groundwater aquifer sample. High mineral purity.'
    },
    {
      sample_id: 'WQ-008',
      location: 'Highland Reservoir East',
      ph: 7.0,
      tds: 175,
      temperature: 21.5,
      turbidity: 0.9,
      sample_date: '2026-08-24',
      sample_time: '10:45',
      notes: 'Stable parameters across seasonal baseline.'
    },
    {
      sample_id: 'WQ-009',
      location: 'Deep Valley Creek',
      ph: 8.8,
      tds: 480,
      temperature: 26.8,
      turbidity: 3.6,
      sample_date: '2026-08-23',
      sample_time: '15:30',
      notes: 'Alkaline runoff noted after agricultural drainage.'
    },
    {
      sample_id: 'WQ-010',
      location: 'South Bay Marina',
      ph: 7.5,
      tds: 290,
      temperature: 25.0,
      turbidity: 1.8,
      sample_date: '2026-08-23',
      sample_time: '12:00',
      notes: 'Coastal boundary testing. Parameters within safety limits.'
    },
    {
      sample_id: 'WQ-011',
      location: 'Pine Valley Stream',
      ph: 6.9,
      tds: 140,
      temperature: 18.5,
      turbidity: 0.7,
      sample_date: '2026-08-22',
      sample_time: '17:15',
      notes: 'Pristine mountain stream reference benchmark.'
    },
    {
      sample_id: 'WQ-012',
      location: 'Urban Stormwater Basin B',
      ph: 6.3,
      tds: 520,
      temperature: 27.1,
      turbidity: 4.8,
      sample_date: '2026-08-22',
      sample_time: '08:40',
      notes: 'Post-storm event silt accumulation and chemical runoff.'
    },
    {
      sample_id: 'WQ-013',
      location: 'Lake View Reservoir',
      ph: 7.3,
      tds: 190,
      temperature: 24.2,
      turbidity: 1.0,
      sample_date: '2026-08-21',
      sample_time: '14:10',
      notes: 'Normal operational sampling cycle.'
    },
    {
      sample_id: 'WQ-014',
      location: 'Metro Treatment Plant #3',
      ph: 7.2,
      tds: 155,
      temperature: 22.3,
      turbidity: 0.4,
      sample_date: '2026-08-21',
      sample_time: '09:00',
      notes: 'Secondary chlorination balance optimal.'
    },
    {
      sample_id: 'WQ-015',
      location: 'Reservoir Alpha West',
      ph: 7.5,
      tds: 205,
      temperature: 23.5,
      turbidity: 0.9,
      sample_date: '2026-08-20',
      sample_time: '15:20',
      notes: 'Clear water index sustained.'
    }
  ];

  const insertSample = db.prepare(`
    INSERT INTO water_samples (
      sample_id, location, ph, tds, temperature, turbidity,
      status, health_index, sample_date, sample_time, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const item of initialSamples) {
    const evaluation = calculateWaterHealthIndex(item);
    insertSample.run(
      item.sample_id,
      item.location,
      item.ph,
      item.tds,
      item.temperature,
      item.turbidity,
      evaluation.status,
      evaluation.score,
      item.sample_date,
      item.sample_time,
      item.notes
    );

    // Process alerts
    processSampleAlerts(db, { ...item, status: evaluation.status });
  }

  // Pre-resolve one alert for demonstration
  db.prepare(`
    UPDATE alerts 
    SET status = 'RESOLVED', resolved_at = datetime('now', '-1 day'), resolved_by = 'Dr. Sarah Marine'
    WHERE id = 1
  `).run();

  console.log(`✅ Database successfully seeded with ${initialSamples.length} water quality samples, 2 users, and alerts.`);
}

if (require.main === module) {
  seedDatabase().then(() => {
    process.exit(0);
  }).catch(err => {
    console.error('Seeding failed:', err);
    process.exit(1);
  });
}

module.exports = seedDatabase;
