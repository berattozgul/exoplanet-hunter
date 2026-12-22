import {
  Archive,
  Calendar,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderKanban,
  HardDrive,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { useToast } from '../components/ui/ToastProvider';
import {
  deleteAnalysisRecord,
  extractApiErrorMessage,
  fetchAnalysisHistory,
  fetchAnalysisRecord,
  fetchStorageStatus,
  getAnalysisExportUrl,
  getHistoryExportUrl,
} from '../services/api';
import type {
  AnalysisRecord,
  AnalysisSummary,
  AnalysisType,
  StorageStatusResponse,
} from '../types/api';

const TYPE_LABELS: Record<AnalysisType, string> = {
  light_curve: 'Light Curve',
  transit_detection: 'BLS Transit',
  ml_prediction: 'ML Prediction',
  target_metadata: 'Target Metadata',
};

const TYPE_BADGE: Record<AnalysisType, 'blue' | 'violet' | 'emerald' | 'amber'> =
  {
    light_curve: 'blue',
    transit_detection: 'violet',
    ml_prediction: 'emerald',
    target_metadata: 'amber',
  };

export function ResearchReportsPage() {
  const { notify } = useToast();
  const [typeFilter, setTypeFilter] = useState<AnalysisType | 'all'>('all');
  const [history, setHistory] = useState<AnalysisSummary[]>([]);
  const [corruptedFiles, setCorruptedFiles] = useState<string[]>([]);
  const [storageStatus, setStorageStatus] =
    useState<StorageStatusResponse | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<AnalysisRecord | null>(
    null
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [histRes, statusRes] = await Promise.all([
        fetchAnalysisHistory({
          analysis_type: typeFilter === 'all' ? undefined : typeFilter,
          limit: 100,
        }),
        fetchStorageStatus(),
      ]);
      setHistory(histRes.analyses);
      setCorruptedFiles(histRes.corrupted_files_skipped);
      setStorageStatus(statusRes);

      if (histRes.analyses.length > 0) {
        const firstId = histRes.analyses[0].analysis_id;
        setDetailLoading(true);
        try {
          const full = await fetchAnalysisRecord(firstId);
          setSelectedRecord(full);
        } finally {
          setDetailLoading(false);
        }
      } else {
        setSelectedRecord(null);
      }
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Unable to load file-based analysis history from FastAPI.'
        )
      );
      setHistory([]);
      setSelectedRecord(null);
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleSelectRow = async (summary: AnalysisSummary) => {
    setDetailLoading(true);
    try {
      const full = await fetchAnalysisRecord(summary.analysis_id);
      setSelectedRecord(full);
    } catch {
      setSelectedRecord(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDelete = async (analysisId: string) => {
    try {
      await deleteAnalysisRecord(analysisId);
      notify({
        tone: 'info',
        title: 'Analysis Record Deleted',
        message: `Removed ${analysisId} from reports/analyses/.`,
      });
      await loadHistory();
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Failed to delete record.');
      setError(msg);
      notify({ tone: 'error', title: 'Delete Failed', message: msg });
    }
  };

  const columns: Array<DataTableColumn<AnalysisSummary>> = useMemo(
    () => [
      {
        key: 'title',
        header: 'Saved Analysis',
        sortable: true,
        sortValue: (r) => r.title,
        render: (r) => (
          <div className="max-w-[230px] whitespace-normal">
            <p className="font-medium text-slate-100">{r.title}</p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
              {r.target_id} · {r.analysis_id}
            </p>
          </div>
        ),
      },
      {
        key: 'analysis_type',
        header: 'Type',
        sortable: true,
        sortValue: (r) => r.analysis_type,
        render: (r) => (
          <Badge variant={TYPE_BADGE[r.analysis_type]}>
            {TYPE_LABELS[r.analysis_type]}
          </Badge>
        ),
      },
      {
        key: 'files',
        header: 'Artifacts',
        render: (r) => (
          <div className="flex flex-wrap gap-1">
            {r.has_raw_fits ? <Badge variant="default">FITS</Badge> : null}
            {r.has_processed_data ? (
              <Badge variant="emerald">
                {(r.processed_format || 'table').toUpperCase()}
              </Badge>
            ) : null}
            <Badge variant="blue">JSON</Badge>
          </div>
        ),
      },
      {
        key: 'created_at',
        header: 'Saved (UTC)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.created_at,
        render: (r) => (
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {new Date(r.created_at).toLocaleString()}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 7 · File-Based Storage (FITS · Parquet · CSV · JSON)"
        title="Research Reports & Analysis History"
        description="Browse saved light curve analyses, BLS transit detections, and ML predictions stored cleanly on disk without any database server. Export structured records in CSV or JSON."
        showDemoBadge={false}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={getHistoryExportUrl('csv', typeFilter)}
              download
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-100 transition hover:bg-emerald-500/25"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export History CSV
            </a>
            <a
              href={getHistoryExportUrl('json', typeFilter)}
              download
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25"
            >
              <FileJson className="h-3.5 w-3.5" />
              Export History JSON
            </a>
            <button
              type="button"
              onClick={() => void loadHistory()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        }
      />

      {/* File-Based Storage Status KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Saved Analyses"
          value={storageStatus?.counts.saved_analyses ?? history.length}
          unit="JSON"
          subtitle="Stored in reports/analyses/"
          icon={Archive}
          accent="blue"
          isDemo={false}
        />
        <StatCard
          label="Original NASA FITS"
          value={storageStatus?.counts.raw_fits_files ?? 0}
          unit={
            storageStatus ? `${storageStatus.total_raw_fits_mb} MB` : 'files'
          }
          subtitle="Unmodified in datasets/raw/fits/"
          icon={HardDrive}
          accent="violet"
          isDemo={false}
        />
        <StatCard
          label="Processed Tables"
          value={storageStatus?.counts.processed_tables ?? 0}
          unit={storageStatus?.parquet_enabled ? 'Parquet' : 'CSV'}
          subtitle="Deduplicated in datasets/processed/"
          icon={Database}
          accent="emerald"
          isDemo={false}
        />
        <StatCard
          label="Generated Exports"
          value={storageStatus?.counts.exported_files ?? 0}
          unit="files"
          subtitle="Zero-database file storage active"
          icon={Download}
          accent="cyan"
          isDemo={false}
        />
      </section>

      {corruptedFiles.length > 0 ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
          Skipped {corruptedFiles.length} corrupted/invalid JSON file(s):{' '}
          <code className="font-mono">{corruptedFiles.join(', ')}</code>
        </div>
      ) : null}

      {/* Type Filters */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <FolderKanban className="h-3.5 w-3.5 text-blue-400" />
            Analysis Type:
          </span>
          {(
            [
              ['all', 'All'],
              ['light_curve', 'Light Curve'],
              ['transit_detection', 'BLS Transit'],
              ['ml_prediction', 'ML Prediction'],
              ['target_metadata', 'Target Metadata'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTypeFilter(val)}
              className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                typeFilter === val
                  ? 'border-blue-500/45 bg-blue-500/15 text-blue-200'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <Badge variant="emerald">No Database Required</Badge>
      </section>

      {/* Split History Table + Full Record Preview */}
      {error ? (
        <ErrorState message={error} onRetry={() => void loadHistory()} />
      ) : (
        <section className="grid gap-6 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <DataTable
              title="Saved Analysis History"
              subtitle="Use 'Save to History' on Light Curve, Transit Detection, or ML Analysis pages to persist runs here."
              data={history}
              columns={columns}
              rowKey={(r) => r.analysis_id}
              selectedRowKey={selectedRecord?.analysis_id ?? null}
              onRowClick={(r) => void handleSelectRow(r)}
              isDemo={false}
              loading={loading}
              emptyMessage="No saved analyses yet. Run any Light Curve, BLS Transit, or ML analysis and click 'Save to History'."
              searchPlaceholder="Search target ID, title, or analysis ID..."
            />
          </div>

          <article className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-6 xl:col-span-5">
            {detailLoading ? (
              <LoadingState compact message="Loading saved JSON record..." />
            ) : selectedRecord ? (
              <>
                <div className="space-y-4">
                  <div className="border-b border-slate-800/70 pb-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={TYPE_BADGE[selectedRecord.analysis_type]}>
                        {TYPE_LABELS[selectedRecord.analysis_type]}
                      </Badge>
                      {selectedRecord.mission ? (
                        <Badge variant="default">{selectedRecord.mission}</Badge>
                      ) : null}
                    </div>
                    <h2 className="mt-2 text-base font-semibold text-white">
                      {selectedRecord.title}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-400">
                      <span>{selectedRecord.analysis_id}</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-violet-400" />
                        {new Date(selectedRecord.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Key Metrics */}
                  {Object.keys(selectedRecord.metrics).length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                        Recorded Metrics
                      </h3>
                      <dl className="grid grid-cols-2 gap-2 text-xs">
                        {Object.entries(selectedRecord.metrics).map(([k, v]) => (
                          <div
                            key={k}
                            className="rounded-lg border border-slate-800/70 bg-[#050914] p-2.5"
                          >
                            <dt className="truncate text-[10px] text-slate-400">
                              {k}
                            </dt>
                            <dd className="mt-0.5 truncate font-mono text-slate-100">
                              {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : null}

                  {/* File References (Raw FITS + Processed Parquet) */}
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                      Linked Data Files (No Bloated Arrays in JSON)
                    </h3>
                    <div className="space-y-2 text-xs">
                      {selectedRecord.raw_observation_ref ? (
                        <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-200">
                              Original FITS
                            </span>
                            <Badge
                              variant={
                                selectedRecord.raw_observation_ref.exists
                                  ? 'emerald'
                                  : 'rose'
                              }
                            >
                              {selectedRecord.raw_observation_ref.exists
                                ? 'Verified'
                                : 'Missing'}
                            </Badge>
                          </div>
                          <p className="mt-1 truncate font-mono text-[11px] text-blue-300">
                            {selectedRecord.raw_observation_ref.relative_path}
                          </p>
                        </div>
                      ) : null}

                      {selectedRecord.processed_data_ref ? (
                        <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-200">
                              Processed Table (
                              {selectedRecord.processed_data_ref.format.toUpperCase()}
                              )
                            </span>
                            <Badge variant="emerald">
                              {selectedRecord.processed_data_ref.row_count ?? 0}{' '}
                              rows
                            </Badge>
                          </div>
                          <p className="mt-1 truncate font-mono text-[11px] text-emerald-300">
                            {selectedRecord.processed_data_ref.relative_path}
                          </p>
                        </div>
                      ) : null}

                      {selectedRecord.record_file ? (
                        <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                          <span className="font-medium text-slate-300">
                            JSON Metadata Record
                          </span>
                          <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
                            {selectedRecord.record_file}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-4">
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={getAnalysisExportUrl(
                        selectedRecord.analysis_id,
                        'csv'
                      )}
                      download
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-100 transition hover:bg-emerald-500/25"
                    >
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </a>
                    <a
                      href={getAnalysisExportUrl(
                        selectedRecord.analysis_id,
                        'json'
                      )}
                      download
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25"
                    >
                      <Download className="h-3.5 w-3.5" />
                      JSON
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDelete(selectedRecord.analysis_id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-400">
                Select a saved analysis record on the left to inspect its
                parameters, file provenance, and CSV/JSON exports.
              </p>
            )}
          </article>
        </section>
      )}
    </div>
  );
}
