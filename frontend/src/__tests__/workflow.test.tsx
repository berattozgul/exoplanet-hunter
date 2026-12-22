import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios, { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/ui/ToastProvider';
import { ResearchReportsPage } from '../pages/ResearchReportsPage';
import * as apiModule from '../services/api';
import { extractApiErrorMessage } from '../services/httpClient';

describe('API Error Handling & Analysis History Workflow', () => {
  it('extractApiErrorMessage extracts FastAPI detail and timeout messages', () => {
    const fastApiErr = new AxiosError(
      'Request failed',
      'ERR_BAD_REQUEST',
      undefined,
      undefined,
      {
        data: { detail: "Target 'UNKNOWN' was not found." },
        status: 404,
        statusText: 'Not Found',
        headers: {},
        config: { headers: new AxiosHeaders() },
      }
    );
    expect(axios.isAxiosError(fastApiErr)).toBe(true);
    expect(extractApiErrorMessage(fastApiErr)).toBe(
      "Target 'UNKNOWN' was not found."
    );

    const timeoutErr = new AxiosError('timeout', 'ECONNABORTED');
    expect(extractApiErrorMessage(timeoutErr)).toContain('timed out');
    expect(extractApiErrorMessage(new Error('Network down'))).toBe(
      'Network down'
    );
  });

  it('ResearchReportsPage loads saved analyses, displays file refs, and recovers from API error', async () => {
    const historySpy = vi
      .spyOn(apiModule, 'fetchAnalysisHistory')
      .mockRejectedValueOnce(new Error('FastAPI temporarily unreachable'))
      .mockResolvedValue({
        total: 1,
        corrupted_files_skipped: [],
        analyses: [
          {
            analysis_id: 'tr_20261222_144830_5283179b',
            created_at: '2026-12-22T14:48:30Z',
            analysis_type: 'transit_detection',
            target_id: 'HAT-P-7',
            mission: 'Kepler',
            title: 'BLS Transit — HAT-P-7 b (P=2.204d)',
            key_metrics: { detected_period_days: 2.2043, sde: 7.43 },
            has_raw_fits: true,
            has_processed_data: true,
            processed_format: 'parquet',
            record_file: 'reports/analyses/tr_hat_p_7.json',
          },
        ],
      });

    vi.spyOn(apiModule, 'fetchStorageStatus').mockResolvedValue({
      storage_mode: 'file-based (no database required)',
      parquet_enabled: true,
      directories: {},
      counts: {
        raw_fits_files: 9,
        raw_catalog_csvs: 1,
        processed_tables: 2,
        saved_analyses: 1,
        exported_files: 2,
      },
      total_raw_fits_mb: 6.317,
      total_processed_mb: 0.042,
    });

    vi.spyOn(apiModule, 'fetchAnalysisRecord').mockResolvedValue({
      analysis_id: 'tr_20261222_144830_5283179b',
      schema_version: '1.0',
      created_at: '2026-12-22T14:48:30Z',
      analysis_type: 'transit_detection',
      target_id: 'HAT-P-7',
      mission: 'Kepler',
      title: 'BLS Transit — HAT-P-7 b (P=2.204d)',
      processing_parameters: { detrend_method: 'savgol_iterative' },
      metrics: { detected_period_days: 2.2043, sde: 7.43 },
      results: {},
      raw_observation_ref: {
        relative_path: 'datasets/raw/fits/kplr010666592-2009166043257_llc.fits',
        filename: 'kplr010666592-2009166043257_llc.fits',
        format: 'fits',
        sha256: 'abc123',
        size_bytes: 500000,
        row_count: null,
        exists: true,
      },
      processed_data_ref: {
        relative_path: 'datasets/processed/hat_p_7.parquet',
        filename: 'hat_p_7.parquet',
        format: 'parquet',
        sha256: 'def456',
        size_bytes: 18000,
        row_count: 750,
        exists: true,
      },
      notes: null,
      record_file: 'reports/analyses/tr_hat_p_7.json',
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <ResearchReportsPage />
        </ToastProvider>
      </MemoryRouter>
    );

    // 1. First load fails gracefully and shows Retry button
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'FastAPI temporarily unreachable'
      );
    });

    // 2. Clicking Retry loads the real saved record and displays its FITS + Parquet provenance
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(
        screen.getAllByText('BLS Transit — HAT-P-7 b (P=2.204d)').length
      ).toBeGreaterThan(0);
    });

    expect(
      screen.getByText('datasets/raw/fits/kplr010666592-2009166043257_llc.fits')
    ).toBeInTheDocument();
    expect(
      screen.getByText('datasets/processed/hat_p_7.parquet')
    ).toBeInTheDocument();
    expect(historySpy).toHaveBeenCalledTimes(2);
  });
});
