export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}

export interface NasaTargetSummary {
  target_id: string;
  planet_name: string;
  host_star: string;
  tic_id: string | null;
  mission: string;
  discovery_facility: string | null;
  discovery_method: string | null;
  discovery_year: number | null;
  orbital_period_days: number | null;
  transit_duration_hrs: number | null;
  transit_depth_ppm: number | null;
  planet_radius_re: number | null;
  planet_mass_me: number | null;
  equilibrium_temp_k: number | null;
  stellar_teff_k: number | null;
  stellar_radius_rsun: number | null;
  stellar_mass_msun: number | null;
  tess_mag: number | null;
  v_mag: number | null;
  distance_pc: number | null;
  ra_deg: number | null;
  dec_deg: number | null;
}

export interface NasaTargetListResponse {
  source: string;
  total_returned: number;
  limit: number;
  offset: number;
  mission_filter: string | null;
  search_query: string | null;
  cached: boolean;
  retrieved_at: string;
  targets: NasaTargetSummary[];
}

export interface MastObservationSummary {
  index: number;
  mission: string;
  author: string | null;
  year: number | null;
  exptime_sec: number | null;
  target_name: string | null;
  distance_arcsec: number | null;
}

export interface NasaTargetDetailResponse {
  source: string;
  query: string;
  target: NasaTargetSummary;
  companion_planets: NasaTargetSummary[];
  available_observations: MastObservationSummary[];
  mast_lookup_warning: string | null;
  retrieved_at: string;
}

export interface FitsHeaderMetadata {
  filename: string;
  telescope: string | null;
  instrument: string | null;
  object_name: string | null;
  author: string | null;
  mission: string | null;
  sector_or_quarter: string | null;
  tic_id: string | null;
  kepler_id: string | null;
  ra_deg: number | null;
  dec_deg: number | null;
  magnitude: number | null;
  time_format: string | null;
  hdu_count: number;
  available_columns: string[];
}

export interface LightCurveStats {
  raw_cadences: number;
  valid_cadences: number;
  returned_points: number;
  removed_quality_flags: number;
  removed_nans: number;
  removed_outliers: number;
  retention_pct: number;
  downsampled: boolean;
  baseline_days: number | null;
  cadence_seconds: number | null;
  median_flux: number | null;
  raw_rms_ppm: number | null;
  rms_ppm: number | null;
  flattened: boolean;
  normalization_method: string;
  detrend_method: string;
  window_length_used: number | null;
  sigma_clip: number | null;
}

export interface DataQualityReport {
  total_raw_cadences: number;
  quality_flagged_cadences: number;
  nan_or_inf_cadences: number;
  sigma_clipped_outliers: number;
  valid_cadences: number;
  retention_pct: number;
  large_gap_count: number;
  quality_flag_breakdown: Record<string, number>;
  pre_detrend_rms_ppm: number | null;
  post_detrend_rms_ppm: number | null;
  noise_reduction_pct: number | null;
}

export interface UnusualVariation {
  id: string;
  time: number;
  start_time: number;
  end_time: number;
  duration_hrs: number;
  cadence_count: number;
  amplitude_ppm: number;
  direction: 'dip' | 'brightening' | string;
  significance_sigma: number;
  classification: string;
  subtype: string;
  rationale: string;
}

export interface FluxHistogramBin {
  bin_center_ppm: number;
  count: number;
}

export interface ReproducibilityMetadata {
  fits_filename: string;
  fits_sha256: string | null;
  apply_quality_mask: boolean;
  normalization_method: string;
  normalization_explanation: string;
  detrend_method: string;
  detrend_explanation: string;
  window_length: number | null;
  polyorder: number;
  sigma_upper: number;
  sigma_lower: number;
  software_versions: Record<string, string>;
}

export interface NasaLightCurvePoint {
  time: number;
  raw_flux: number | null;
  pdcsap_flux: number | null;
  trend_flux: number | null;
  flattened_flux: number | null;
  flux_error: number | null;
}

export interface NasaLightCurveResponse {
  source: string;
  target_query: string;
  time_unit: string;
  flux_unit: string;
  fits_metadata: FitsHeaderMetadata;
  stats: LightCurveStats;
  quality_report: DataQualityReport;
  reproducibility: ReproducibilityMetadata;
  unusual_variations: UnusualVariation[];
  flux_histogram: FluxHistogramBin[];
  available_observations: MastObservationSummary[];
  points: NasaLightCurvePoint[];
  retrieved_at: string;
}

export interface BlsPeriodogramPoint {
  period_days: number;
  power: number;
  sde: number;
}

export interface BlsPeakCandidate {
  rank: number;
  period_days: number;
  sde: number;
  power: number;
  duration_hrs: number;
  depth_ppm: number;
  harmonic_relation: string | null;
}

export interface BlsPhaseFoldedPoint {
  phase: number;
  flux: number;
  model_flux: number;
}

export interface BlsPhaseBinnedPoint {
  phase: number;
  flux: number;
  flux_err: number | null;
  count: number;
}

export interface DetectedTransitEvent {
  transit_number: number;
  epoch_time: number;
  in_transit_points: number;
  observed_depth_ppm: number | null;
  parity: string;
}

export interface TransitLightCurvePoint {
  time: number;
  flux: number;
  model_flux: number;
  in_transit: boolean;
}

export interface TransitVettingMetrics {
  sde: number;
  transit_snr: number;
  transit_count: number;
  in_transit_cadences: number;
  odd_depth_ppm: number | null;
  even_depth_ppm: number | null;
  odd_even_sigma: number | null;
  secondary_depth_ppm: number | null;
  secondary_snr: number | null;
  vetting_status: string;
  flags: string[];
}

export interface CatalogComparison {
  matched: boolean;
  planet_name: string | null;
  host_star: string | null;
  catalog_period_days: number | null;
  detected_period_days: number;
  period_diff_pct: number | null;
  harmonic_match: string | null;
  catalog_duration_hrs: number | null;
  detected_duration_hrs: number;
  duration_diff_pct: number | null;
  catalog_depth_ppm: number | null;
  detected_depth_ppm: number;
  depth_diff_pct: number | null;
  assessment: string;
  notes: string;
}

export interface TransitDetectionResponse {
  source: string;
  target_query: string;
  time_unit: string;
  fits_metadata: FitsHeaderMetadata;
  available_observations: MastObservationSummary[];
  min_period_days: number;
  max_period_days: number;
  sde_threshold: number;
  detrend_method: string;
  baseline_days: number;
  detected_period_days: number;
  transit_epoch: number;
  transit_duration_hrs: number;
  transit_depth_ppm: number;
  depth_err_ppm: number | null;
  vetting: TransitVettingMetrics;
  catalog_comparison: CatalogComparison;
  top_peaks: BlsPeakCandidate[];
  transit_events: DetectedTransitEvent[];
  periodogram: BlsPeriodogramPoint[];
  phase_folded: BlsPhaseFoldedPoint[];
  phase_binned: BlsPhaseBinnedPoint[];
  light_curve_overlay: TransitLightCurvePoint[];
  limitations: string[];
  retrieved_at: string;
}

export interface MlConfusionMatrix {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export interface MlFeatureImportanceItem {
  feature_key: string;
  feature: string;
  category: string;
  importance: number;
}

export interface MlRocPoint {
  fpr: number;
  tpr: number;
  baseline: number;
}

export interface MlPrPoint {
  recall: number;
  precision: number;
}

export interface TrainedModelMetrics {
  model_id: 'xgboost' | 'random_forest' | 'logistic_regression' | string;
  model_name: string;
  description: string;
  best_params: Record<string, unknown>;
  cv_pr_auc: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  pr_auc: number;
  confusion_matrix: MlConfusionMatrix;
  feature_importance: MlFeatureImportanceItem[];
  roc_curve: MlRocPoint[];
  pr_curve: MlPrPoint[];
}

export interface CandidateScoreSample {
  kepoi_name: string;
  kepid: number;
  period_days: number;
  depth_ppm: number;
  snr: number | null;
  planet_probability: number;
  priority_band: string;
}

export interface CandidateCohortScoring {
  total_candidates_scored: number;
  high_priority_ge_0_7: number;
  moderate_priority_0_4_to_0_7: number;
  low_priority_lt_0_4: number;
  sample_predictions: CandidateScoreSample[];
}

export interface DatasetSplitSummary {
  source: string;
  total_rows: number;
  confirmed_count: number;
  false_positive_count: number;
  candidate_count: number;
  labeled_used_for_supervised: number;
  train_samples: number;
  test_samples: number;
  train_unique_stars: number;
  test_unique_stars: number;
  overlapping_host_stars: number;
  positive_class_rate_pct: number;
  split_strategy: string;
  imbalance_strategy: string;
  feature_count: number;
  feature_names: string[];
  excluded_leakage_columns: string[];
}

export interface MlMetricsResponse {
  trained_at: string;
  best_model_id: string;
  dataset: DatasetSplitSummary;
  models: TrainedModelMetrics[];
  candidate_cohort_scoring: CandidateCohortScoring;
  limitations: string[];
}

export interface MlPredictRequest {
  model_id: 'xgboost' | 'random_forest' | 'logistic_regression';
  period_days: number;
  duration_hrs: number;
  depth_ppm: number;
  snr: number;
  impact?: number | null;
  planet_radius_re?: number | null;
  equilibrium_temp_k?: number | null;
  stellar_teff_k?: number | null;
  stellar_radius_rsun?: number | null;
  stellar_slogg?: number | null;
  magnitude?: number | null;
}

export interface MlPredictResponse {
  model_id: string;
  model_name: string;
  planet_candidate_probability: number;
  false_positive_probability: number;
  predicted_label: string;
  priority_tier: string;
  used_features: Record<string, number | null>;
  imputed_features: string[];
  scientific_disclaimer: string;
  predicted_at: string;
}

export interface TargetMlPredictionResponse {
  target_query: string;
  fits_filename: string;
  sector_or_quarter: string | null;
  bls_period_days: number;
  bls_duration_hrs: number;
  bls_depth_ppm: number;
  bls_sde: number;
  bls_snr: number;
  catalog_planet_name: string | null;
  catalog_assessment: string;
  prediction: MlPredictResponse;
}

export type AnalysisType =
  | 'light_curve'
  | 'transit_detection'
  | 'ml_prediction'
  | 'target_metadata';

export interface FileReference {
  relative_path: string;
  filename: string;
  format: string;
  sha256: string | null;
  size_bytes: number | null;
  row_count: number | null;
  exists: boolean;
}

export interface AnalysisRecordCreate {
  analysis_type: AnalysisType;
  target_id: string;
  mission?: string | null;
  title?: string | null;
  processing_parameters: Record<string, unknown>;
  metrics: Record<string, unknown>;
  results?: Record<string, unknown>;
  raw_fits_filename?: string | null;
  processed_points?: Array<Record<string, unknown>> | null;
  notes?: string | null;
}

export interface AnalysisRecord {
  analysis_id: string;
  schema_version: string;
  created_at: string;
  analysis_type: AnalysisType;
  target_id: string;
  mission: string | null;
  title: string;
  processing_parameters: Record<string, unknown>;
  metrics: Record<string, unknown>;
  results: Record<string, unknown>;
  raw_observation_ref: FileReference | null;
  processed_data_ref: FileReference | null;
  notes: string | null;
  record_file: string | null;
}

export interface AnalysisSummary {
  analysis_id: string;
  created_at: string;
  analysis_type: AnalysisType;
  target_id: string;
  mission: string | null;
  title: string;
  key_metrics: Record<string, unknown>;
  has_raw_fits: boolean;
  has_processed_data: boolean;
  processed_format: string | null;
  record_file: string;
}

export interface AnalysisHistoryResponse {
  total: number;
  corrupted_files_skipped: string[];
  analyses: AnalysisSummary[];
}

export interface StorageStatusResponse {
  storage_mode: string;
  parquet_enabled: boolean;
  directories: Record<string, string>;
  counts: Record<string, number>;
  total_raw_fits_mb: number;
  total_processed_mb: number;
}
