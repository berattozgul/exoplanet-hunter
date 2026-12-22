import axios, { AxiosError, type AxiosInstance } from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export const httpClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => Promise.reject(error)
);

export function extractApiErrorMessage(
  err: unknown,
  fallback = 'Unexpected API error'
): string {
  if (axios.isAxiosError(err)) {
    const detail = (err.response?.data as { detail?: string } | undefined)
      ?.detail;
    if (detail) return detail;
    if (err.code === 'ECONNABORTED') {
      return 'Request timed out while communicating with the backend API.';
    }
    return err.message || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}
