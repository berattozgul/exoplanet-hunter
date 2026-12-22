import type { HealthResponse } from '../types/api';
import { httpClient } from './httpClient';

export { API_BASE_URL, extractApiErrorMessage, httpClient as api } from './httpClient';
export { fetchTargetDetail, fetchTargets, type FetchTargetsParams } from './targetsService';
export { fetchLightCurve, type FetchLightCurveParams } from './lightCurveService';
export { fetchTransitDetection, type FetchTransitDetectionParams } from './transitService';
export {
  fetchMlMetrics,
  predictMlFromFeatures,
  predictMlFromTarget,
} from './mlService';
export {
  deleteAnalysisRecord,
  fetchAnalysisHistory,
  fetchAnalysisRecord,
  fetchStorageStatus,
  getAnalysisExportUrl,
  getHistoryExportUrl,
  saveAnalysisRecord,
} from './analysesService';

export async function fetchHealth(): Promise<HealthResponse> {
  const { data } = await httpClient.get<HealthResponse>('/health', {
    timeout: 8000,
  });
  return data;
}

export default httpClient;
