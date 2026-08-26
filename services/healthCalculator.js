/**
 * Water Quality Index (WQI) & Parameter Evaluation Service
 * Evaluates water sample parameters based on standardized environmental & WHO/EPA thresholds.
 */

// Default threshold configurations
const DEFAULT_THRESHOLDS = {
  ph: { minIdeal: 6.5, maxIdeal: 8.5, minAcceptable: 6.0, maxAcceptable: 9.0, unit: 'pH' },
  tds: { idealMax: 300, acceptableMax: 600, unit: 'mg/L' },
  turbidity: { idealMax: 1.0, acceptableMax: 4.0, unit: 'NTU' },
  temperature: { minIdeal: 18.0, maxIdeal: 26.0, minAcceptable: 14.0, maxAcceptable: 30.0, unit: '°C' }
};

/**
 * Score parameter from 0 to 100
 */
function scoreParameter(param, value, thresholds = DEFAULT_THRESHOLDS) {
  const num = parseFloat(value);
  if (isNaN(num)) return { score: 50, status: 'MODERATE', message: 'Invalid value' };

  switch (param) {
    case 'ph': {
      const { minIdeal, maxIdeal, minAcceptable, maxAcceptable } = thresholds.ph;
      if (num >= minIdeal && num <= maxIdeal) {
        return { score: 100, status: 'GOOD', label: 'Optimal pH balance' };
      }
      if ((num >= minAcceptable && num < minIdeal) || (num > maxIdeal && num <= maxAcceptable)) {
        return { score: 70, status: 'MODERATE', label: num < minIdeal ? 'Slightly Acidic' : 'Slightly Alkaline' };
      }
      return { score: 30, status: 'POOR', label: num < minAcceptable ? 'Highly Acidic' : 'Highly Alkaline' };
    }

    case 'tds': {
      const { idealMax, acceptableMax } = thresholds.tds;
      if (num <= idealMax) {
        return { score: 100, status: 'GOOD', label: 'Low dissolved solids' };
      }
      if (num <= acceptableMax) {
        return { score: 72, status: 'MODERATE', label: 'Acceptable mineral level' };
      }
      if (num <= 1000) {
        return { score: 40, status: 'POOR', label: 'High dissolved solids' };
      }
      return { score: 15, status: 'POOR', label: 'Critical dissolved solids' };
    }

    case 'turbidity': {
      const { idealMax, acceptableMax } = thresholds.turbidity;
      if (num <= idealMax) {
        return { score: 100, status: 'GOOD', label: 'Crystal clear water' };
      }
      if (num <= acceptableMax) {
        return { score: 70, status: 'MODERATE', label: 'Slightly murky' };
      }
      return { score: 30, status: 'POOR', label: 'High particulate cloudiness' };
    }

    case 'temperature': {
      const { minIdeal, maxIdeal, minAcceptable, maxAcceptable } = thresholds.temperature;
      if (num >= minIdeal && num <= maxIdeal) {
        return { score: 100, status: 'GOOD', label: 'Optimal thermal range' };
      }
      if ((num >= minAcceptable && num < minIdeal) || (num > maxIdeal && num <= maxAcceptable)) {
        return { score: 75, status: 'MODERATE', label: num < minIdeal ? 'Cool water' : 'Warm water' };
      }
      return { score: 35, status: 'POOR', label: num < minAcceptable ? 'Excessively cold' : 'Thermal stress level' };
    }

    default:
      return { score: 75, status: 'MODERATE', label: 'Standard' };
  }
}

/**
 * Calculates overall Water Health Index (0 - 100%) and categorizes status
 * Weights: pH (30%), TDS (25%), Turbidity (25%), Temperature (20%)
 */
function calculateWaterHealthIndex(sample, thresholds = DEFAULT_THRESHOLDS) {
  const phEval = scoreParameter('ph', sample.ph, thresholds);
  const tdsEval = scoreParameter('tds', sample.tds, thresholds);
  const turbEval = scoreParameter('turbidity', sample.turbidity, thresholds);
  const tempEval = scoreParameter('temperature', sample.temperature, thresholds);

  const weightedScore = Math.round(
    (phEval.score * 0.30) +
    (tdsEval.score * 0.25) +
    (turbEval.score * 0.25) +
    (tempEval.score * 0.20)
  );

  let overallStatus = 'GOOD';
  let statusDescription = 'Water quality is within safe, optimal environmental parameters.';

  if (weightedScore < 65 || phEval.status === 'POOR' || tdsEval.status === 'POOR' || turbEval.status === 'POOR') {
    overallStatus = 'POOR';
    statusDescription = 'Critical parameter deviations detected. Immediate remediation recommended.';
  } else if (weightedScore < 85 || phEval.status === 'MODERATE' || tdsEval.status === 'MODERATE' || turbEval.status === 'MODERATE' || tempEval.status === 'MODERATE') {
    overallStatus = 'MODERATE';
    statusDescription = 'Water quality is acceptable but shows moderate deviations requiring periodic monitoring.';
  }

  return {
    score: Math.min(100, Math.max(0, weightedScore)),
    status: overallStatus,
    description: statusDescription,
    parameters: {
      ph: { value: parseFloat(sample.ph), unit: 'pH', score: phEval.score, status: phEval.status, label: phEval.label },
      tds: { value: parseFloat(sample.tds), unit: 'mg/L', score: tdsEval.score, status: tdsEval.status, label: tdsEval.label },
      turbidity: { value: parseFloat(sample.turbidity), unit: 'NTU', score: turbEval.score, status: turbEval.status, label: turbEval.label },
      temperature: { value: parseFloat(sample.temperature), unit: '°C', score: tempEval.score, status: tempEval.status, label: tempEval.label }
    }
  };
}

module.exports = {
  DEFAULT_THRESHOLDS,
  scoreParameter,
  calculateWaterHealthIndex
};
