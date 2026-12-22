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
  removed_nans: number;
  removed_outliers: number;
  downsampled: boolean;
  baseline_days: number | null;
  cadence_seconds: number | null;
  median_flux: number | null;
  rms_ppm: number | null;
  flattened: boolean;
  window_length_used: number | null;
  sigma_clip: number | null;
}

export interface NasaLightCurvePoint {
  time: number;
  raw_flux: number | null;
  pdcsap_flux: number | null;
  flattened_flux: number | null;
  flux_error: number | null;
}

export interface NasaLightCurveResponse {
  source: string;
  target_query: string;
  time_unit: string;
  fits_metadata: FitsHeaderMetadata;
  stats: LightCurveStats;
  available_observations: MastObservationSummary[];
  points: NasaLightCurvePoint[];
  retrieved_at: string;
}
