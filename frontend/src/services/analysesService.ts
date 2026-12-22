import type {
  AnalysisHistoryResponse,
  AnalysisRecord,
  AnalysisRecordCreate,
  StorageStatusResponse,
} from '../types/api';
import { API_BASE_URL, httpClient } from './httpClient';

export async function saveAnalysisRecord(
  payload: AnalysisRecordCreate
): Promise<AnalysisRecord> {
  const { data } = await httpClient.post<AnalysisRecord>('/analyses', payload, {
    timeout: 20000,
  });
  return data;
}

export async function fetchAnalysisHistory(
  params: { analysis_type?: string; target_id?: string; limit?: number } = {}
): Promise<AnalysisHistoryResponse> {
  const { data } = await httpClient.get<AnalysisHistoryResponse>('/analyses', {
    params,
    timeout: 15000,
  });
  return data;
}

export async function fetchAnalysisRecord(
  analysisId: string
): Promise<AnalysisRecord> {
  const { data } = await httpClient.get<AnalysisRecord>(
    `/analyses/${encodeURIComponent(analysisId)}`,
    { timeout: 15000 }
  );
  return data;
}

export async function deleteAnalysisRecord(analysisId: string): Promise<void> {
  await httpClient.delete(`/analyses/${encodeURIComponent(analysisId)}`, {
    timeout: 15000,
  });
}

export async function fetchStorageStatus(): Promise<StorageStatusResponse> {
  const { data } = await httpClient.get<StorageStatusResponse>(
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
