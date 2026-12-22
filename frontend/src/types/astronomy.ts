export type MissionName = 'Kepler' | 'K2' | 'TESS';

export type DispositionStatus =
  | 'Candidate'
  | 'Confirmed'
  | 'False Positive'
  | 'Under Review';

export interface DemoMetadata {
  isDemonstration: true;
  sourceNote: string;
}

export interface ExoplanetRecord {
  id: string;
  targetId: string;
  hostStar: string;
  mission: MissionName;
  sectorOrQuarter: string;
  orbitalPeriodDays: number;
  transitDurationHrs: number;
  transitDepthPpm: number;
  planetRadiusRe: number;
  equilibriumTempK: number;
  snr: number;
  stellarMag: number;
  disposition: DispositionStatus;
  confidenceScore: number;
}

export interface LightCurvePoint {
  timeBjd: number;
  rawFlux: number;
  pdcsapFlux: number;
  flattenedFlux: number;
  fluxError: number;
}

export interface PeriodogramPoint {
  periodDays: number;
  power: number;
  sde: number;
}

export interface PhaseFoldedPoint {
  phase: number;
  flux: number;
  modelFlux: number;
}

export interface TransitCandidate {
  id: string;
  targetId: string;
  mission: MissionName;
  periodDays: number;
  epochBjd: number;
  durationHrs: number;
  depthPpm: number;
  snr: number;
  oddEvenSigma: number;
  vettingStatus: 'Pass' | 'Review' | 'Flagged';
}

export interface ModelMetricSummary {
  modelId: 'xgboost' | 'random_forest' | 'ensemble';
  modelName: string;
  description: string;
  rocAuc: number;
  precision: number;
  recall: number;
  f1Score: number;
  prAuc: number;
  trainingSamples: number;
  confusionMatrix: {
    tp: number;
    fp: number;
    fn: number;
    tn: number;
  };
  featureImportance: Array<{
    feature: string;
    importance: number;
    category: 'Transit Shape' | 'Signal Strength' | 'Centroid / Odd-Even' | 'Stellar';
  }>;
  rocCurve: Array<{
    fpr: number;
    tpr: number;
    baseline: number;
  }>;
}

export interface ResearchReport {
  id: string;
  title: string;
  category: 'Transit Vetting' | 'Light Curve QA' | 'ML Benchmark' | 'Mission Summary';
  mission: MissionName | 'Multi-Mission';
  createdAt: string;
  status: 'Template Ready' | 'Draft Placeholder' | 'Awaiting Real Data';
  targetScope: string;
  summary: string;
  sections: Array<{
    heading: string;
    content: string;
  }>;
}
