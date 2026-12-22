import type { NasaLightCurveResponse } from '../types/api';
import { httpClient } from './httpClient';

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
  const { data } = await httpClient.get<NasaLightCurveResponse>(
    `/light-curves/${encodeURIComponent(targetId)}`,
    {
      params,
      timeout: 60000,
    }
  );
  return data;
}
