import type {
  NasaTargetDetailResponse,
  NasaTargetListResponse,
} from '../types/api';
import { httpClient } from './httpClient';

export interface FetchTargetsParams {
  search?: string;
  mission?: string;
  limit?: number;
  offset?: number;
}

export async function fetchTargets(
  params: FetchTargetsParams = {}
): Promise<NasaTargetListResponse> {
  const { data } = await httpClient.get<NasaTargetListResponse>('/targets', {
    params,
    timeout: 30000,
  });
  return data;
}

export async function fetchTargetDetail(
  targetId: string,
  includeMast = true
): Promise<NasaTargetDetailResponse> {
  const { data } = await httpClient.get<NasaTargetDetailResponse>(
    `/targets/${encodeURIComponent(targetId)}`,
    {
      params: { include_mast: includeMast },
      timeout: 35000,
    }
  );
  return data;
}
