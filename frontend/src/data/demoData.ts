import type {
  ExoplanetRecord,
  LightCurvePoint,
  ModelMetricSummary,
  PeriodogramPoint,
  PhaseFoldedPoint,
  ResearchReport,
  TransitCandidate,
} from '../types/astronomy';

/**
 * NOTE: All records and waveforms in this file are SYNTHETIC DEMONSTRATION PLACEHOLDERS
 * created solely for Phase 2 UI/UX layout and interactive chart validation.
 * They do not represent real astronomical measurements or discoveries.
 */

export const DEMO_EXOPLANET_RECORDS: ExoplanetRecord[] = [
  {
    id: 'demo-01',
    targetId: 'DEMO-TIC-00104',
    hostStar: 'Demo Star Alpha (G2V)',
    mission: 'TESS',
    sectorOrQuarter: 'Sector 14 (Demo)',
    orbitalPeriodDays: 4.182,
    transitDurationHrs: 2.94,
    transitDepthPpm: 1420,
    planetRadiusRe: 2.38,
    equilibriumTempK: 940,
    snr: 18.4,
    stellarMag: 10.42,
    disposition: 'Candidate',
    confidenceScore: 0.91,
  },
  {
    id: 'demo-02',
    targetId: 'DEMO-KIC-00219',
    hostStar: 'Demo Star Beta (K1V)',
    mission: 'Kepler',
    sectorOrQuarter: 'Quarter 09 (Demo)',
    orbitalPeriodDays: 12.645,
    transitDurationHrs: 4.12,
    transitDepthPpm: 860,
    planetRadiusRe: 1.74,
    equilibriumTempK: 615,
    snr: 14.1,
    stellarMag: 12.18,
    disposition: 'Confirmed',
    confidenceScore: 0.96,
  },
  {
    id: 'demo-03',
    targetId: 'DEMO-TIC-00388',
    hostStar: 'Demo Star Gamma (M1V)',
    mission: 'TESS',
    sectorOrQuarter: 'Sector 22 (Demo)',
    orbitalPeriodDays: 2.714,
    transitDurationHrs: 1.65,
    transitDepthPpm: 2890,
    planetRadiusRe: 1.52,
    equilibriumTempK: 540,
    snr: 22.7,
    stellarMag: 11.05,
    disposition: 'Candidate',
    confidenceScore: 0.87,
  },
  {
    id: 'demo-04',
    targetId: 'DEMO-EPIC-00412',
    hostStar: 'Demo Star Delta (F8V)',
    mission: 'K2',
    sectorOrQuarter: 'Campaign 05 (Demo)',
    orbitalPeriodDays: 7.891,
    transitDurationHrs: 3.48,
    transitDepthPpm: 5120,
    planetRadiusRe: 8.65,
    equilibriumTempK: 1180,
    snr: 31.2,
    stellarMag: 9.84,
    disposition: 'False Positive',
    confidenceScore: 0.14,
  },
  {
    id: 'demo-05',
    targetId: 'DEMO-KIC-00507',
    hostStar: 'Demo Star Epsilon (G5V)',
    mission: 'Kepler',
    sectorOrQuarter: 'Quarter 12 (Demo)',
    orbitalPeriodDays: 28.43,
    transitDurationHrs: 5.8,
    transitDepthPpm: 620,
    planetRadiusRe: 1.92,
    equilibriumTempK: 485,
    snr: 11.6,
    stellarMag: 13.04,
    disposition: 'Under Review',
    confidenceScore: 0.72,
  },
  {
    id: 'demo-06',
    targetId: 'DEMO-TIC-00631',
    hostStar: 'Demo Star Zeta (K4V)',
    mission: 'TESS',
    sectorOrQuarter: 'Sector 41 (Demo)',
    orbitalPeriodDays: 6.329,
    transitDurationHrs: 2.41,
    transitDepthPpm: 1940,
    planetRadiusRe: 2.86,
    equilibriumTempK: 710,
    snr: 16.9,
    stellarMag: 10.89,
    disposition: 'Confirmed',
    confidenceScore: 0.94,
  },
  {
    id: 'demo-07',
    targetId: 'DEMO-EPIC-00745',
    hostStar: 'Demo Star Eta (G0V)',
    mission: 'K2',
    sectorOrQuarter: 'Campaign 11 (Demo)',
    orbitalPeriodDays: 19.104,
    transitDurationHrs: 4.95,
    transitDepthPpm: 410,
    planetRadiusRe: 1.31,
    equilibriumTempK: 590,
    snr: 9.2,
    stellarMag: 11.76,
    disposition: 'Under Review',
    confidenceScore: 0.64,
  },
  {
    id: 'demo-08',
    targetId: 'DEMO-KIC-00890',
    hostStar: 'Demo Star Theta (F6V)',
    mission: 'Kepler',
    sectorOrQuarter: 'Quarter 04 (Demo)',
    orbitalPeriodDays: 1.942,
    transitDurationHrs: 2.28,
    transitDepthPpm: 6840,
    planetRadiusRe: 11.4,
    equilibriumTempK: 1620,
    snr: 42.5,
    stellarMag: 10.12,
    disposition: 'False Positive',
    confidenceScore: 0.08,
  },
];

/** Deterministic pseudo-noise for repeatable synthetic demonstration waveforms */
function pseudoNoise(index: number, amplitude: number): number {
  const wave =
    Math.sin(index * 12.9898) * 43758.5453 -
    Math.floor(Math.sin(index * 12.9898) * 43758.5453);
  return (wave - 0.5) * 2 * amplitude;
}

export function generateDemoLightCurve(
  periodDays = 4.18,
  depth = 0.0045,
  points = 140
): LightCurvePoint[] {
  const result: LightCurvePoint[] = [];
  const startBjd = 2458683.0;
  const totalDays = 24.0;
  const transitHalfWidth = 0.24;

  for (let i = 0; i < points; i++) {
    const t = (i / (points - 1)) * totalDays;
    const timeBjd = Number((startBjd + t).toFixed(3));
    const phasePos = ((t + 1.4) % periodDays) - periodDays / 2;
    const inTransit = Math.abs(phasePos) < transitHalfWidth;

    const transitDip = inTransit
      ? depth * Math.cos((phasePos / transitHalfWidth) * (Math.PI / 2))
      : 0;

    const stellarDrift =
      0.0022 * Math.sin((t / totalDays) * Math.PI * 3.2) +
      0.0011 * Math.cos((t / totalDays) * Math.PI * 1.4);
    const noise = pseudoNoise(i + 17, 0.00055);

    const flattenedFlux = Number((1.0 - transitDip + noise).toFixed(6));
    const pdcsapFlux = Number(
      (1.0 + stellarDrift * 0.45 - transitDip + noise).toFixed(6)
    );
    const rawFlux = Number(
      (1.0 + stellarDrift - transitDip + noise * 1.35).toFixed(6)
    );

    result.push({
      timeBjd,
      rawFlux,
      pdcsapFlux,
      flattenedFlux,
      fluxError: 0.00045,
    });
  }

  return result;
}

export function generateDemoPeriodogram(
  peakPeriod = 4.18,
  minPeriod = 1.0,
  maxPeriod = 15.0
): PeriodogramPoint[] {
  const points: PeriodogramPoint[] = [];
  const steps = 110;

  for (let i = 0; i <= steps; i++) {
    const periodDays = Number(
      (minPeriod + (i / steps) * (maxPeriod - minPeriod)).toFixed(2)
    );
    const mainPeak =
      14.5 * Math.exp(-Math.pow((periodDays - peakPeriod) / 0.22, 2));
    const harmonicPeak =
      6.4 * Math.exp(-Math.pow((periodDays - peakPeriod * 2) / 0.3, 2));
    const subHarmonic =
      4.2 * Math.exp(-Math.pow((periodDays - peakPeriod / 2) / 0.18, 2));
    const baseline = 1.3 + Math.abs(pseudoNoise(i + 31, 0.85));

    const sde = Number(
      (baseline + mainPeak + harmonicPeak + subHarmonic).toFixed(2)
    );
    const power = Number((sde * 0.00042).toFixed(5));

    points.push({ periodDays, power, sde });
  }

  return points;
}

export function generateDemoPhaseFoldedCurve(
  depth = 0.0045
): PhaseFoldedPoint[] {
  const points: PhaseFoldedPoint[] = [];
  const steps = 90;

  for (let i = 0; i <= steps; i++) {
    const phase = Number((-0.15 + (i / steps) * 0.3).toFixed(4));
    const width = 0.032;
    const absPhase = Math.abs(phase);

    let dip = 0;
    if (absPhase < width * 0.65) {
      dip = depth;
    } else if (absPhase < width) {
      const ratio = (width - absPhase) / (width * 0.35);
      dip = depth * ratio;
    }

    const modelFlux = Number((1.0 - dip).toFixed(6));
    const flux = Number((modelFlux + pseudoNoise(i + 73, 0.00042)).toFixed(6));

    points.push({ phase, flux, modelFlux });
  }

  return points;
}

export const DEMO_TRANSIT_CANDIDATES: TransitCandidate[] = [
  {
    id: 'tr-01',
    targetId: 'DEMO-TIC-00104',
    mission: 'TESS',
    periodDays: 4.182,
    epochBjd: 2458684.42,
    durationHrs: 2.94,
    depthPpm: 1420,
    snr: 18.4,
    oddEvenSigma: 0.42,
    vettingStatus: 'Pass',
  },
  {
    id: 'tr-02',
    targetId: 'DEMO-KIC-00219',
    mission: 'Kepler',
    periodDays: 12.645,
    epochBjd: 2455112.18,
    durationHrs: 4.12,
    depthPpm: 860,
    snr: 14.1,
    oddEvenSigma: 0.68,
    vettingStatus: 'Pass',
  },
  {
    id: 'tr-03',
    targetId: 'DEMO-KIC-00507',
    mission: 'Kepler',
    periodDays: 28.43,
    epochBjd: 2455409.75,
    durationHrs: 5.8,
    depthPpm: 620,
    snr: 11.6,
    oddEvenSigma: 1.54,
    vettingStatus: 'Review',
  },
  {
    id: 'tr-04',
    targetId: 'DEMO-EPIC-00412',
    mission: 'K2',
    periodDays: 7.891,
    epochBjd: 2457144.09,
    durationHrs: 3.48,
    depthPpm: 5120,
    snr: 31.2,
    oddEvenSigma: 4.15,
    vettingStatus: 'Flagged',
  },
];

export const DEMO_MISSION_DISTRIBUTION = [
  { mission: 'Kepler (Demo)', lightCurves: 420, candidates: 64 },
  { mission: 'TESS (Demo)', lightCurves: 685, candidates: 92 },
  { mission: 'K2 (Demo)', lightCurves: 215, candidates: 28 },
];

export const DEMO_ML_MODELS: ModelMetricSummary[] = [
  {
    modelId: 'xgboost',
    modelName: 'XGBoost Vetting Classifier (Demo)',
    description:
      'Gradient-boosted decision tree architecture planned for tabular transit & centroid vetting features.',
    rocAuc: 0.948,
    precision: 0.912,
    recall: 0.894,
    f1Score: 0.903,
    prAuc: 0.931,
    trainingSamples: 8400,
    confusionMatrix: { tp: 742, fp: 71, fn: 88, tn: 1199 },
    featureImportance: [
      { feature: 'Transit SNR', importance: 0.24, category: 'Signal Strength' },
      {
        feature: 'Odd-Even Depth Ratio',
        importance: 0.19,
        category: 'Centroid / Odd-Even',
      },
      {
        feature: 'Secondary Eclipse Depth',
        importance: 0.16,
        category: 'Transit Shape',
      },
      {
        feature: 'Ingress/Duration Ratio',
        importance: 0.14,
        category: 'Transit Shape',
      },
      {
        feature: 'Centroid Offset Sigma',
        importance: 0.12,
        category: 'Centroid / Odd-Even',
      },
      {
        feature: 'Stellar Density Match',
        importance: 0.09,
        category: 'Stellar',
      },
      {
        feature: 'Orbital Period (log)',
        importance: 0.06,
        category: 'Transit Shape',
      },
    ],
    rocCurve: [
      { fpr: 0.0, tpr: 0.0, baseline: 0.0 },
      { fpr: 0.04, tpr: 0.62, baseline: 0.04 },
      { fpr: 0.09, tpr: 0.79, baseline: 0.09 },
      { fpr: 0.16, tpr: 0.89, baseline: 0.16 },
      { fpr: 0.28, tpr: 0.94, baseline: 0.28 },
      { fpr: 0.45, tpr: 0.97, baseline: 0.45 },
      { fpr: 0.7, tpr: 0.99, baseline: 0.7 },
      { fpr: 1.0, tpr: 1.0, baseline: 1.0 },
    ],
  },
  {
    modelId: 'random_forest',
    modelName: 'Random Forest Baseline (Demo)',
    description:
      'Scikit-learn ensemble baseline planned for transparent feature benchmarking against XGBoost.',
    rocAuc: 0.921,
    precision: 0.884,
    recall: 0.867,
    f1Score: 0.875,
    prAuc: 0.902,
    trainingSamples: 8400,
    confusionMatrix: { tp: 719, fp: 94, fn: 111, tn: 1176 },
    featureImportance: [
      { feature: 'Transit SNR', importance: 0.22, category: 'Signal Strength' },
      {
        feature: 'Secondary Eclipse Depth',
        importance: 0.18,
        category: 'Transit Shape',
      },
      {
        feature: 'Odd-Even Depth Ratio',
        importance: 0.17,
        category: 'Centroid / Odd-Even',
      },
      {
        feature: 'Centroid Offset Sigma',
        importance: 0.15,
        category: 'Centroid / Odd-Even',
      },
      {
        feature: 'Ingress/Duration Ratio',
        importance: 0.12,
        category: 'Transit Shape',
      },
      {
        feature: 'Stellar Density Match',
        importance: 0.1,
        category: 'Stellar',
      },
      {
        feature: 'Orbital Period (log)',
        importance: 0.06,
        category: 'Transit Shape',
      },
    ],
    rocCurve: [
      { fpr: 0.0, tpr: 0.0, baseline: 0.0 },
      { fpr: 0.05, tpr: 0.56, baseline: 0.05 },
      { fpr: 0.12, tpr: 0.75, baseline: 0.12 },
      { fpr: 0.21, tpr: 0.85, baseline: 0.21 },
      { fpr: 0.35, tpr: 0.92, baseline: 0.35 },
      { fpr: 0.55, tpr: 0.96, baseline: 0.55 },
      { fpr: 0.78, tpr: 0.985, baseline: 0.78 },
      { fpr: 1.0, tpr: 1.0, baseline: 1.0 },
    ],
  },
  {
    modelId: 'ensemble',
    modelName: 'Stacked Vetting Ensemble (Demo)',
    description:
      'Planned meta-classifier blending tabular transit features with phase-folded waveform embeddings.',
    rocAuc: 0.961,
    precision: 0.931,
    recall: 0.916,
    f1Score: 0.923,
    prAuc: 0.947,
    trainingSamples: 8400,
    confusionMatrix: { tp: 760, fp: 56, fn: 70, tn: 1214 },
    featureImportance: [
      { feature: 'Transit SNR', importance: 0.23, category: 'Signal Strength' },
      {
        feature: 'Odd-Even Depth Ratio',
        importance: 0.2,
        category: 'Centroid / Odd-Even',
      },
      {
        feature: 'Ingress/Duration Ratio',
        importance: 0.17,
        category: 'Transit Shape',
      },
      {
        feature: 'Secondary Eclipse Depth',
        importance: 0.15,
        category: 'Transit Shape',
      },
      {
        feature: 'Centroid Offset Sigma',
        importance: 0.11,
        category: 'Centroid / Odd-Even',
      },
      {
        feature: 'Stellar Density Match',
        importance: 0.08,
        category: 'Stellar',
      },
      {
        feature: 'Orbital Period (log)',
        importance: 0.06,
        category: 'Transit Shape',
      },
    ],
    rocCurve: [
      { fpr: 0.0, tpr: 0.0, baseline: 0.0 },
      { fpr: 0.03, tpr: 0.68, baseline: 0.03 },
      { fpr: 0.08, tpr: 0.84, baseline: 0.08 },
      { fpr: 0.15, tpr: 0.92, baseline: 0.15 },
      { fpr: 0.26, tpr: 0.96, baseline: 0.26 },
      { fpr: 0.42, tpr: 0.982, baseline: 0.42 },
      { fpr: 0.68, tpr: 0.994, baseline: 0.68 },
      { fpr: 1.0, tpr: 1.0, baseline: 1.0 },
    ],
  },
];

export const DEMO_RESEARCH_REPORTS: ResearchReport[] = [
  {
    id: 'rep-001',
    title: 'Template: TESS Sector Photometry & Detrending QA Report',
    category: 'Light Curve QA',
    mission: 'TESS',
    createdAt: '2026-12-20',
    status: 'Template Ready',
    targetScope: 'DEMO-TIC-00104 (Synthetic Layout)',
    summary:
      'Demonstration report structure outlining SAP/PDCSAP comparison, Savitzky-Golay detrending windows, and sigma-clipping thresholds.',
    sections: [
      {
        heading: '1. Observation Scope (Demonstration Placeholder)',
        content:
          'This section will summarize MAST light curve ingestion metadata including cadence (2-min / 10-min FFI), observation baseline in BTJD, and quality-flag mask counts once connected to Lightkurve.',
      },
      {
        heading: '2. Detrending & Noise Floor Diagnostics',
        content:
          'Documents pre- and post-flattening CDPP/RMS scatter metrics, outlier rejection counts, and momentum dump masking applied prior to Box Least Squares search.',
      },
      {
        heading: '3. Data Caveats',
        content:
          'No real astronomical observations are included in this Phase 2 template. Figures and tables will populate dynamically after backend ingestion endpoints are implemented.',
      },
    ],
  },
  {
    id: 'rep-002',
    title: 'Template: Box Least Squares Transit Candidate Vetting Sheet',
    category: 'Transit Vetting',
    mission: 'Kepler',
    createdAt: '2026-12-21',
    status: 'Awaiting Real Data',
    targetScope: 'DEMO-KIC-00219 (Synthetic Layout)',
    summary:
      'Standardized vetting checklist covering periodogram SDE peak significance, odd-even transit depth consistency, and secondary eclipse checks.',
    sections: [
      {
        heading: '1. BLS Detection Summary',
        content:
          'Captures best-fit orbital period, mid-transit epoch (BJD), transit duration, and signal-to-noise ratio extracted from astropy.timeseries.BoxLeastSquares.',
      },
      {
        heading: '2. False-Positive Rejection Checks',
        content:
          'Evaluates V-shaped vs. U-shaped ingress morphology, odd-even transit depth sigma difference, and centroid motion to separate eclipsing binaries from planetary transits.',
      },
    ],
  },
  {
    id: 'rep-003',
    title: 'Template: XGBoost vs. Random Forest Vetting Benchmark',
    category: 'ML Benchmark',
    mission: 'Multi-Mission',
    createdAt: '2026-12-22',
    status: 'Draft Placeholder',
    targetScope: 'Kepler KOI + TESS TOI Schema (Planned)',
    summary:
      'Evaluation report blueprint for cross-validated ROC-AUC, PR-AUC, calibration curves, and SHAP/feature importance diagnostics.',
    sections: [
      {
        heading: '1. Dataset Split & Leakage Controls',
        content:
          'Details star-grouped train/validation/test splits so multiple threshold-crossing events from the same host star never leak across folds.',
      },
      {
        heading: '2. Comparative Model Metrics',
        content:
          'Tracks precision-recall tradeoffs at high-purity operating thresholds suitable for prioritizing follow-up spectroscopic observations.',
      },
    ],
  },
  {
    id: 'rep-004',
    title: 'Template: Multi-Mission Pipeline Readiness Summary',
    category: 'Mission Summary',
    mission: 'K2',
    createdAt: '2026-12-22',
    status: 'Template Ready',
    targetScope: 'End-to-End Platform Architecture',
    summary:
      'High-level operational report aggregating ingestion throughput, database catalog counts, and model artifact versioning.',
    sections: [
      {
        heading: '1. Pipeline Overview',
        content:
          'Tracks end-to-end orchestration from NASA MAST / Exoplanet Archive ingestion through SQLAlchemy persistence and FastAPI inference endpoints.',
      },
    ],
  },
];
