import type { TransitDetectionResponse } from '../types/api';
import { httpClient } from './httpClient';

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
  const { data } = await httpClient.get<TransitDetectionResponse>(
    `/transits/${encodeURIComponent(targetId)}`,
    {
      params,
      timeout: 65000,
    }
  );
  return data;
}
