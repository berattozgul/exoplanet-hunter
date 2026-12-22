import axios, { AxiosError, type AxiosInstance } from 'axios';
import type {
  AnalysisHistoryResponse,
  AnalysisRecord,
  AnalysisRecordCreate,
  HealthResponse,
  MlMetricsResponse,
  MlPredictRequest,
  MlPredictResponse,
  NasaLightCurveResponse,
  NasaTargetDetailResponse,
  NasaTargetListResponse,
  StorageStatusResponse,
  TargetMlPredictionResponse,
  TransitDetectionResponse,
} from '../types/api';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

export function extractApiErrorMessage(
  err: unknown,
  fallback = 'Unexpected API error'
): string {
  if (axios.isAxiosError(err)) {
    const detail = (err.response?.data as { detail?: string } | undefined)
      ?.detail;
    if (detail) return detail;
    return err.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const { data } = await api.get<HealthResponse>('/health', { timeout: 8000 });
  return data;
}

export interface FetchTargetsParams {
  search?: string;
  mission?: string;
  limit?: number;
  offset?: number;
}

export async function fetchTargets(
  params: FetchTargetsParams = {}
): Promise<NasaTargetListResponse> {
  const { data } = await api.get<NasaTargetListResponse>('/targets', {
    params,
    timeout: 30000,
  });
  return data;
}

export async function fetchTargetDetail(
  targetId: string,
  includeMast = true
): Promise<NasaTargetDetailResponse> {
  const { data } = await api.get<NasaTargetDetailResponse>(
    `/targets/${encodeURIComponent(targetId)}`,
    {
      params: { include_mast: includeMast },
      timeout: 35000,
    }
  );
  return data;
}

export interface FetchLightCurveParams {
  mission?: string;
  sector?: number;
  quarter?: number;
  observation_index?: number;
  apply_quality_mask?: boolean;
  normalization_method?: 'median' | 'mean' | 'ppm';
  detrend_method?: 'savgol_iterative' | 'savgol' | 'rolling_median' | 'none';
  flatten?: boolean;
  window_length?: number;
  polyorder?: number;
  sigma?: number;
  max_points?: number;
}

export async function fetchLightCurve(
  targetId: string,
  params: FetchLightCurveParams = {}
): Promise<NasaLightCurveResponse> {
  const { data } = await api.get<NasaLightCurveResponse>(
    `/light-curves/${encodeURIComponent(targetId)}`,
    {
      params,
      timeout: 60000,
    }
  );
  return data;
}

export interface FetchTransitDetectionParams {
  mission?: string;
  sector?: number;
  quarter?: number;
  observation_index?: number;
  min_period?: number;
  max_period?: number;
  n_periods?: number;
  detrend_method?: 'savgol_iterative' | 'savgol' | 'rolling_median' | 'none';
  window_length?: number;
  sigma?: number;
  sde_threshold?: number;
  catalog_name?: string;
}

export async function fetchTransitDetection(
  targetId: string,
  params: FetchTransitDetectionParams = {}
): Promise<TransitDetectionResponse> {
  const { data } = await api.get<TransitDetectionResponse>(
    `/transits/${encodeURIComponent(targetId)}`,
    {
      params,
      timeout: 65000,
    }
  );
  return data;
}

export async function fetchMlMetrics(): Promise<MlMetricsResponse> {
  const { data } = await api.get<MlMetricsResponse>('/ml/metrics', {
    timeout: 15000,
  });
  return data;
}

export async function predictMlFromFeatures(
  payload: MlPredictRequest
): Promise<MlPredictResponse> {
  const { data } = await api.post<MlPredictResponse>('/ml/predict', payload, {
    timeout: 15000,
  });
  return data;
}

export async function predictMlFromTarget(
  targetId: string,
  params: {
    model_id?: 'xgboost' | 'random_forest' | 'logistic_regression';
    mission?: string;
    catalog_name?: string;
  } = {}
): Promise<TargetMlPredictionResponse> {
  const { data } = await api.get<TargetMlPredictionResponse>(
    `/ml/predict-target/${encodeURIComponent(targetId)}`,
    {
      params,
      timeout: 65000,
    }
  );
  return data;
}

export async function saveAnalysisRecord(
  payload: AnalysisRecordCreate
): Promise<AnalysisRecord> {
  const { data } = await api.post<AnalysisRecord>('/analyses', payload, {
    timeout: 20000,
  });
  return data;
}

export async function fetchAnalysisHistory(
  params: { analysis_type?: string; target_id?: string; limit?: number } = {}
): Promise<AnalysisHistoryResponse> {
  const { data } = await api.get<AnalysisHistoryResponse>('/analyses', {
    params,
    timeout: 15000,
  });
  return data;
}

export async function fetchAnalysisRecord(
  analysisId: string
): Promise<AnalysisRecord> {
  const { data } = await api.get<AnalysisRecord>(
    `/analyses/${encodeURIComponent(analysisId)}`,
    { timeout: 15000 }
  );
  return data;
}

export async function deleteAnalysisRecord(analysisId: string): Promise<void> {
  await api.delete(`/analyses/${encodeURIComponent(analysisId)}`, {
    timeout: 15000,
  });
}

export async function fetchStorageStatus(): Promise<StorageStatusResponse> {
  const { data } = await api.get<StorageStatusResponse>(
    '/analyses/storage/status',
    { timeout: 10000 }
  );
  return data;
}

export function getAnalysisExportUrl(
  analysisId: string,
  format: 'json' | 'csv'
): string {
  return `${API_BASE_URL}/analyses/${encodeURIComponent(analysisId)}/export?format=${format}`;
}

export function getHistoryExportUrl(
  format: 'json' | 'csv',
  analysisType?: string
): string {
  const params = new URLSearchParams({ format });
  if (analysisType && analysisType !== 'all') {
    params.set('analysis_type', analysisType);
  }
  return `${API_BASE_URL}/analyses/export/history?${params.toString()}`;
}

export default api;
