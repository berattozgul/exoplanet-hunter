import type {
  MlMetricsResponse,
  MlPredictRequest,
  MlPredictResponse,
  TargetMlPredictionResponse,
} from '../types/api';
import { httpClient } from './httpClient';

export async function fetchMlMetrics(): Promise<MlMetricsResponse> {
  const { data } = await httpClient.get<MlMetricsResponse>('/ml/metrics', {
    timeout: 15000,
  });
  return data;
}

export async function predictMlFromFeatures(
  payload: MlPredictRequest
): Promise<MlPredictResponse> {
  const { data } = await httpClient.post<MlPredictResponse>(
    '/ml/predict',
    payload,
    { timeout: 15000 }
  );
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
  const { data } = await httpClient.get<TargetMlPredictionResponse>(
    `/ml/predict-target/${encodeURIComponent(targetId)}`,
    {
      params,
      timeout: 65000,
    }
  );
  return data;
}
