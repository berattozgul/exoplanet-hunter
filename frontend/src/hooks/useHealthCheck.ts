import { useCallback, useEffect, useState } from 'react';
import { fetchHealth } from '../services/api';
import type { HealthResponse } from '../types/api';

interface UseHealthCheckResult {
  data: HealthResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useHealthCheck(): UseHealthCheckResult {
  const [data, setData] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchHealth();
      setData(response);
    } catch (err) {
      setData(null);
      setError(
        err instanceof Error ? err.message : 'Unable to reach backend API'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, error, refresh };
}
