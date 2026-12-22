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
