/**
 * Alert Engine Service
 * Automatically detects water quality threshold breaches and generates or resolves alerts.
 */

const { DEFAULT_THRESHOLDS } = require('./healthCalculator');

/**
 * Evaluates a water sample against configured threshold rules
 * @returns {Array} List of triggered alert objects
 */
function evaluateSampleAlerts(sample, thresholds = DEFAULT_THRESHOLDS) {
  const alerts = [];
  const ph = parseFloat(sample.ph);
  const tds = parseFloat(sample.tds);
  const turbidity = parseFloat(sample.turbidity);
  const temp = parseFloat(sample.temperature);

  // pH Alert Checks
  if (ph < thresholds.ph.minAcceptable) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'pH',
      value: ph,
      threshold: `< ${thresholds.ph.minAcceptable} pH`,
      severity: 'CRITICAL',
      message: `Critically acidic water detected at ${sample.location} (${ph} pH). Risk to aquatic life.`,
      status: 'ACTIVE'
    });
  } else if (ph > thresholds.ph.maxAcceptable) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'pH',
      value: ph,
      threshold: `> ${thresholds.ph.maxAcceptable} pH`,
      severity: 'CRITICAL',
      message: `Critically alkaline water detected at ${sample.location} (${ph} pH). Treatment adjustment required.`,
      status: 'ACTIVE'
    });
  } else if (ph < thresholds.ph.minIdeal) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'pH',
      value: ph,
      threshold: `< ${thresholds.ph.minIdeal} pH`,
      severity: 'WARNING',
      message: `Slightly low pH level recorded at ${sample.location} (${ph} pH).`,
      status: 'ACTIVE'
    });
  } else if (ph > thresholds.ph.maxIdeal) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'pH',
      value: ph,
      threshold: `> ${thresholds.ph.maxIdeal} pH`,
      severity: 'WARNING',
      message: `Elevated pH level recorded at ${sample.location} (${ph} pH).`,
      status: 'ACTIVE'
    });
  }

  // TDS Alert Checks
  if (tds > thresholds.tds.acceptableMax) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'TDS',
      value: tds,
      threshold: `> ${thresholds.tds.acceptableMax} mg/L`,
      severity: 'CRITICAL',
      message: `High Total Dissolved Solids detected at ${sample.location} (${tds} mg/L). Exceeds safe threshold.`,
      status: 'ACTIVE'
    });
  } else if (tds > thresholds.tds.idealMax) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'TDS',
      value: tds,
      threshold: `> ${thresholds.tds.idealMax} mg/L`,
      severity: 'WARNING',
      message: `Moderate mineral concentration recorded at ${sample.location} (${tds} mg/L).`,
      status: 'ACTIVE'
    });
  }

  // Turbidity Alert Checks
  if (turbidity > thresholds.turbidity.acceptableMax) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'Turbidity',
      value: turbidity,
      threshold: `> ${thresholds.turbidity.acceptableMax} NTU`,
      severity: 'CRITICAL',
      message: `Severe particulate cloudiness / high turbidity at ${sample.location} (${turbidity} NTU). Filtration required.`,
      status: 'ACTIVE'
    });
  } else if (turbidity > thresholds.turbidity.idealMax) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'Turbidity',
      value: turbidity,
      threshold: `> ${thresholds.turbidity.idealMax} NTU`,
      severity: 'WARNING',
      message: `Elevated turbidity observed at ${sample.location} (${turbidity} NTU).`,
      status: 'ACTIVE'
    });
  }

  // Temperature Alert Checks
  if (temp > thresholds.temperature.maxAcceptable) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'Temperature',
      value: temp,
      threshold: `> ${thresholds.temperature.maxAcceptable} °C`,
      severity: 'WARNING',
      message: `Thermal anomaly: High water temperature at ${sample.location} (${temp} °C).`,
      status: 'ACTIVE'
    });
  } else if (temp < thresholds.temperature.minAcceptable) {
    alerts.push({
      sample_id: sample.sample_id,
      parameter: 'Temperature',
      value: temp,
      threshold: `< ${thresholds.temperature.minAcceptable} °C`,
      severity: 'WARNING',
      message: `Low temperature alert: Freezing or sub-optimal thermal level at ${sample.location} (${temp} °C).`,
      status: 'ACTIVE'
    });
  }

  return alerts;
}

/**
 * Process sample alerts into SQLite database
 */
function processSampleAlerts(db, sample) {
  const alerts = evaluateSampleAlerts(sample);
  
  const insertStmt = db.prepare(`
    INSERT INTO alerts (sample_id, parameter, value, threshold, severity, message, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', datetime('now'))
  `);

  // First delete any pending ACTIVE alerts for this sample to avoid duplicates on edit
  db.prepare(`DELETE FROM alerts WHERE sample_id = ? AND status = 'ACTIVE'`).run(sample.sample_id);

  const insertMany = db.transaction((alertList) => {
    for (const a of alertList) {
      insertStmt.run(a.sample_id, a.parameter, a.value, a.threshold, a.severity, a.message);
    }
  });

  if (alerts.length > 0) {
    insertMany(alerts);
  }

  return alerts;
}

module.exports = {
  evaluateSampleAlerts,
  processSampleAlerts
};
