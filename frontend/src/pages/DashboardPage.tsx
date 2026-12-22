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
            <span className="font-mono font-medium text-[#8eb4f5]">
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
        eyebrow="Overview"
        title="Observatory Dashboard"
        description="System status, NASA Exoplanet Archive records, Kepler KOI classifier benchmarks, and saved analysis runs."
        showDemoBadge={false}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/light-curve"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#324b75] bg-[#1a2942] px-3.5 py-1.5 text-xs font-medium text-[#dce8fc] transition hover:bg-[#223657]"
            >
              Light Curve Lab
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/transit-detection"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2a2f3b] bg-[#161920] px-3.5 py-1.5 text-xs font-medium text-[#d4d8e1] transition hover:border-[#394050] hover:text-white"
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
      <section className="rounded-lg border border-[#222630] bg-[#12141a] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#52b788]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">
              Live FastAPI Telemetry (
              <code className="font-mono text-xs text-[#8eb4f5]">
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
            className="rounded-lg border border-[#2b303c] bg-[#161920] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-[#1e222c] disabled:opacity-50"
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
            <div className="rounded-md border border-[#1f232c] bg-[#0e1015] p-3">
              <dt className="text-[#7c8496]">Service</dt>
              <dd className="mt-1 font-medium text-[#e6e8ec]">
                {health.service}
              </dd>
            </div>
            <div className="rounded-md border border-[#1f232c] bg-[#0e1015] p-3">
              <dt className="text-[#7c8496]">Status</dt>
              <dd className="mt-1 font-mono font-semibold uppercase text-[#6bc295]">
                {health.status}
              </dd>
            </div>
            <div className="rounded-md border border-[#1f232c] bg-[#0e1015] p-3">
              <dt className="text-[#7c8496]">Storage Engine</dt>
              <dd className="mt-1 font-mono text-[#d4d8e1]">
                {storageStatus?.parquet_enabled
                  ? 'FITS + Parquet + JSON'
                  : 'FITS + CSV + JSON'}
              </dd>
            </div>
            <div className="rounded-md border border-[#1f232c] bg-[#0e1015] p-3">
              <dt className="text-[#7c8496]">Last Verified</dt>
              <dd className="mt-1 font-mono text-[#d4d8e1] tabular-nums">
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
              colors={['#6c98eb', '#9a8ec2', '#d99b43']}
              valueFormatter={(v) => `${v.toFixed(2)}%`}
            />
          </ChartCard>
        </div>

        <section className="flex flex-col justify-between rounded-lg border border-[#222630] bg-[#12141a] p-4 sm:p-5 xl:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#1f232c] pb-3">
              <div className="flex items-center gap-2">
                <Archive className="h-4 w-4 text-[#6c98eb]" />
                <h2 className="text-sm font-semibold text-white">
                  Recent Saved Analyses
                </h2>
              </div>
              <Link
                to="/reports"
                className="text-xs font-medium text-[#8eb4f5] hover:text-blue-200"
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
                <code className="font-mono text-[#8eb4f5]">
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
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-1 transition hover:bg-[#1e222c]/40"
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

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#1f232c] pt-3">
            <Link
              to="/explorer"
              className="rounded-md border border-[#222630] bg-[#0e1015] p-2.5 text-center text-[11px] font-medium text-[#b5bcc9] transition hover:border-[#343b4b] hover:text-white"
            >
              <Database className="mx-auto mb-1 h-4 w-4 text-[#6c98eb]" />
              Explorer
            </Link>
            <Link
              to="/transit-detection"
              className="rounded-md border border-[#222630] bg-[#0e1015] p-2.5 text-center text-[11px] font-medium text-[#b5bcc9] transition hover:border-[#343b4b] hover:text-white"
            >
              <Orbit className="mx-auto mb-1 h-4 w-4 text-[#9a8ec2]" />
              BLS Engine
            </Link>
            <Link
              to="/ml-analysis"
              className="rounded-md border border-[#222630] bg-[#0e1015] p-2.5 text-center text-[11px] font-medium text-[#b5bcc9] transition hover:border-[#343b4b] hover:text-white"
            >
              <BrainCircuit className="mx-auto mb-1 h-4 w-4 text-[#52b788]" />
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
