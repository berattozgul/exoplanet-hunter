import {
  Archive,
  ArrowRight,
  BrainCircuit,
  Database,
  Globe2,
  Orbit,
  Radio,
  Server,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { InteractiveBarChart } from '../components/charts/InteractiveBarChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { useToast } from '../components/ui/ToastProvider';
import { useHealthCheck } from '../hooks/useHealthCheck';
import {
  extractApiErrorMessage,
  fetchAnalysisHistory,
  fetchMlMetrics,
  fetchStorageStatus,
  fetchTargets,
} from '../services/api';
import type {
  AnalysisSummary,
  MlMetricsResponse,
  NasaTargetSummary,
  StorageStatusResponse,
} from '../types/api';

export function DashboardPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const {
    data: health,
    loading: healthLoading,
    error: healthError,
    refresh: refreshHealth,
  } = useHealthCheck();

  const [targets, setTargets] = useState<NasaTargetSummary[]>([]);
  const [mlMetrics, setMlMetrics] = useState<MlMetricsResponse | null>(null);
  const [recentAnalyses, setRecentAnalyses] = useState<AnalysisSummary[]>([]);
  const [storageStatus, setStorageStatus] =
    useState<StorageStatusResponse | null>(null);
  const [dashLoading, setDashLoading] = useState(true);
  const [dashError, setDashError] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setDashLoading(true);
    setDashError(null);
    try {
      const [targetsRes, mlRes, histRes, storageRes] = await Promise.all([
        fetchTargets({ limit: 8 }),
        fetchMlMetrics(),
        fetchAnalysisHistory({ limit: 5 }),
        fetchStorageStatus(),
      ]);
      setTargets(targetsRes.targets);
      setMlMetrics(mlRes);
      setRecentAnalyses(histRes.analyses);
      setStorageStatus(storageRes);
    } catch (err) {
      setDashError(
        extractApiErrorMessage(
          err,
          'Unable to load live dashboard telemetry from FastAPI.'
        )
      );
    } finally {
      setDashLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const bestModel = useMemo(() => {
    if (!mlMetrics) return null;
    return (
      mlMetrics.models.find((m) => m.model_id === mlMetrics.best_model_id) ??
      mlMetrics.models[0] ??
      null
    );
  }, [mlMetrics]);

  const mlBenchmarkData = useMemo(() => {
    if (!mlMetrics) return [];
    return mlMetrics.models.map((m) => ({
      model:
        m.model_id === 'xgboost'
          ? 'XGBoost'
          : m.model_id === 'random_forest'
            ? 'Random Forest'
            : 'Logistic Reg.',
      rocAuc: Number((m.roc_auc * 100).toFixed(2)),
      prAuc: Number((m.pr_auc * 100).toFixed(2)),
    }));
  }, [mlMetrics]);

  const targetColumns: Array<DataTableColumn<NasaTargetSummary>> = useMemo(
    () => [
      {
        key: 'planet_name',
        header: 'Planet / Host',
        sortable: true,
        sortValue: (r) => r.planet_name,
        render: (r) => (
          <div>
            <span className="font-mono font-medium text-blue-300">
              {r.planet_name}
            </span>
            <p className="text-[10px] text-slate-400">
              {r.tic_id || r.host_star}
            </p>
          </div>
        ),
      },
      {
        key: 'mission',
        header: 'Mission',
        sortable: true,
        sortValue: (r) => r.mission,
        render: (r) => (
          <Badge variant={r.mission === 'TESS' ? 'blue' : 'violet'}>
            {r.mission}
          </Badge>
        ),
      },
      {
        key: 'orbital_period_days',
        header: 'Period (d)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.orbital_period_days ?? -1,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.orbital_period_days !== null
              ? r.orbital_period_days.toFixed(3)
              : '—'}
          </span>
        ),
      },
      {
        key: 'transit_depth_ppm',
        header: 'Depth (ppm)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.transit_depth_ppm ?? -1,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.transit_depth_ppm !== null
              ? Math.round(r.transit_depth_ppm).toLocaleString()
              : '—'}
          </span>
        ),
      },
      {
        key: 'planet_radius_re',
        header: 'Radius (R⊕)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.planet_radius_re ?? -1,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.planet_radius_re !== null ? r.planet_radius_re.toFixed(2) : '—'}
          </span>
        ),
      },
    ],
    []
  );

  const handlePing = async () => {
    await refreshHealth();
    notify({
      tone: 'info',
      title: 'Backend Health Checked',
      message: 'Verified FastAPI /api/health telemetry status.',
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Observatory Mission Control"
        title="Exoplanet Detection Dashboard"
        description="End-to-end astronomical platform connecting NASA Exoplanet Archive, NASA MAST FITS photometry, Astropy BLS transit detection, and Kepler KOI machine learning classifiers."
        showDemoBadge={false}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/light-curve"
              className="inline-flex items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-500/15 px-4 py-2 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25"
            >
              Light Curve Lab
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/transit-detection"
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-500/25"
            >
              BLS Transit Engine
            </Link>
          </div>
        }
      />

      {/* Live KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="FastAPI Core"
          value={healthLoading ? '...' : health ? 'Online' : 'Offline'}
          unit={health ? `v${health.version}` : undefined}
          subtitle={
            health
              ? `${health.service} (${health.environment})`
              : 'Start uvicorn on port 8000'
          }
          icon={Server}
          accent="emerald"
          isDemo={false}
        />
        <StatCard
          label="NASA KOI Training Set"
          value={
            dashLoading
              ? '...'
              : mlMetrics
                ? mlMetrics.dataset.total_rows.toLocaleString()
                : '—'
          }
          unit="KOIs"
          subtitle={
            mlMetrics
              ? `${mlMetrics.dataset.confirmed_count.toLocaleString()} confirmed · 0 star overlap`
              : 'NASA Exoplanet Archive'
          }
          icon={Globe2}
          accent="blue"
          isDemo={false}
        />
        <StatCard
          label="Best ML Classifier"
          value={
            dashLoading
              ? '...'
              : bestModel
                ? `${(bestModel.roc_auc * 100).toFixed(1)}%`
                : '—'
          }
          unit="ROC-AUC"
          subtitle={
            bestModel
              ? `${bestModel.model_name} · PR-AUC ${bestModel.pr_auc.toFixed(3)}`
              : 'Evaluated on held-out Kepler stars'
          }
          icon={BrainCircuit}
          accent="violet"
          isDemo={false}
        />
        <StatCard
          label="File-Based Storage"
          value={
            dashLoading
              ? '...'
              : storageStatus
                ? storageStatus.counts.saved_analyses
                : '—'
          }
          unit="saved"
          subtitle={
            storageStatus
              ? `${storageStatus.counts.raw_fits_files} FITS (${storageStatus.total_raw_fits_mb} MB) · ${storageStatus.counts.processed_tables} Parquet`
              : 'Zero-database FITS/Parquet/JSON'
          }
          icon={Archive}
          accent="cyan"
          isDemo={false}
        />
      </section>

      {/* Live FastAPI Health Panel */}
      <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">
              Live FastAPI Telemetry (
              <code className="font-mono text-xs text-blue-300">
                /api/health
              </code>
              )
            </h2>
            <Badge variant={health ? 'emerald' : 'rose'}>
              {health ? 'Connected' : 'Disconnected'}
            </Badge>
          </div>
          <button
            type="button"
            onClick={() => void handlePing()}
            disabled={healthLoading}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
          >
            {healthLoading ? 'Checking...' : 'Ping API'}
          </button>
        </div>

        {healthLoading ? (
          <LoadingState
            compact
            message="Querying FastAPI health endpoint..."
            subMessage="GET http://localhost:8000/api/health"
          />
        ) : healthError ? (
          <ErrorState
            compact
            title="Backend API Unreachable"
            message="Could not reach the local FastAPI server. Ensure uvicorn is running on port 8000."
            details={healthError}
            onRetry={() => void refreshHealth()}
          />
        ) : health ? (
          <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800/80 bg-[#050914] p-3">
              <dt className="text-slate-400">Service</dt>
              <dd className="mt-1 font-medium text-slate-100">
                {health.service}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-[#050914] p-3">
              <dt className="text-slate-400">Status</dt>
              <dd className="mt-1 font-mono font-semibold uppercase text-emerald-400">
                {health.status}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-[#050914] p-3">
              <dt className="text-slate-400">Storage Engine</dt>
              <dd className="mt-1 font-mono text-slate-200">
                {storageStatus?.parquet_enabled
                  ? 'FITS + Parquet + JSON'
                  : 'FITS + CSV + JSON'}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-[#050914] p-3">
              <dt className="text-slate-400">Last Verified</dt>
              <dd className="mt-1 font-mono text-slate-200 tabular-nums">
                {new Date(health.timestamp).toLocaleTimeString()}
              </dd>
            </div>
          </dl>
        ) : null}
      </section>

      {/* Live ML Model Benchmark + Recent Analysis History */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ChartCard
            title="Trained Classifier Benchmark (Real NASA KOI Test Set)"
            subtitle="Held-out star-grouped PR-AUC (%) across XGBoost, Random Forest, and Logistic Regression."
            isDemo={false}
            loading={dashLoading}
            error={dashError}
            onRetry={() => void loadDashboardData()}
            footer="Metrics computed on 1,505 unseen KOIs with 0 overlapping host stars."
          >
            <InteractiveBarChart
              data={mlBenchmarkData}
              categoryKey="model"
              valueKey="prAuc"
              valueName="PR-AUC (%)"
              height={265}
              colors={['#38bdf8', '#8b5cf6', '#fbbf24']}
              valueFormatter={(v) => `${v.toFixed(2)}%`}
            />
          </ChartCard>
        </div>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 xl:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
              <div className="flex items-center gap-2">
                <Archive className="h-4 w-4 text-blue-400" />
                <h2 className="text-sm font-semibold text-white">
                  Recent Saved Analyses
                </h2>
              </div>
              <Link
                to="/reports"
                className="text-xs font-medium text-blue-300 hover:text-blue-200"
              >
                View All →
              </Link>
            </div>

            {dashLoading ? (
              <div className="mt-4">
                <LoadingState compact message="Loading analysis history..." />
              </div>
            ) : recentAnalyses.length === 0 ? (
              <p className="mt-6 text-xs leading-relaxed text-slate-400">
                No analyses saved yet. Open Light Curve Analysis, Transit
                Detection, or ML Analysis and click{' '}
                <strong className="text-slate-200">Save to History</strong> to
                persist reproducible records in{' '}
                <code className="font-mono text-blue-300">
                  reports/analyses/
                </code>
                .
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-800/60">
                {recentAnalyses.map((item) => (
                  <li key={item.analysis_id} className="py-2.5">
                    <Link
                      to="/reports"
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-1 transition hover:bg-slate-800/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-100">
                          {item.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                          {item.target_id} ·{' '}
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                      </div>
                      <Badge variant="violet">{item.analysis_type}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-800/70 pt-3">
            <Link
              to="/explorer"
              className="rounded-xl border border-slate-800 bg-[#050914] p-2.5 text-center text-[11px] font-medium text-slate-300 transition hover:border-blue-500/40 hover:text-white"
            >
              <Database className="mx-auto mb-1 h-4 w-4 text-blue-400" />
              Explorer
            </Link>
            <Link
              to="/transit-detection"
              className="rounded-xl border border-slate-800 bg-[#050914] p-2.5 text-center text-[11px] font-medium text-slate-300 transition hover:border-violet-500/40 hover:text-white"
            >
              <Orbit className="mx-auto mb-1 h-4 w-4 text-violet-400" />
              BLS Engine
            </Link>
            <Link
              to="/ml-analysis"
              className="rounded-xl border border-slate-800 bg-[#050914] p-2.5 text-center text-[11px] font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-white"
            >
              <BrainCircuit className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
              ML Vetting
            </Link>
          </div>
        </section>
      </section>

      {/* Live NASA Exoplanet Archive Table */}
      <DataTable
        title="Live NASA Exoplanet Archive Targets (pscomppars)"
        subtitle="Click any real NASA target row to open its MAST light curve in Light Curve Analysis."
        data={targets}
        columns={targetColumns}
        rowKey={(row) => row.target_id}
        pageSize={6}
        isDemo={false}
        loading={dashLoading}
        error={dashError}
        onRetry={() => void loadDashboardData()}
        searchPlaceholder="Filter live NASA targets..."
        onRowClick={(row) =>
          navigate(
            `/light-curve?target=${encodeURIComponent(row.tic_id || row.host_star)}`
          )
        }
      />
    </div>
  );
}
