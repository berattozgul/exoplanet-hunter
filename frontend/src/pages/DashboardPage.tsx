import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Database,
  Orbit,
  Radio,
  Server,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { InteractiveBarChart } from '../components/charts/InteractiveBarChart';
import { InteractiveLineChart } from '../components/charts/InteractiveLineChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DemoDataBanner } from '../components/ui/DemoDataBanner';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import {
  DEMO_EXOPLANET_RECORDS,
  DEMO_MISSION_DISTRIBUTION,
  generateDemoLightCurve,
} from '../data/demoData';
import { useHealthCheck } from '../hooks/useHealthCheck';
import type { ExoplanetRecord } from '../types/astronomy';

const DISPOSITION_BADGE: Record<
  ExoplanetRecord['disposition'],
  'emerald' | 'blue' | 'amber' | 'rose'
> = {
  Confirmed: 'emerald',
  Candidate: 'blue',
  'Under Review': 'amber',
  'False Positive': 'rose',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const { data: health, loading: healthLoading, error: healthError, refresh } =
    useHealthCheck();
  const [fluxMode, setFluxMode] = useState<'flattenedFlux' | 'rawFlux'>(
    'flattenedFlux'
  );

  const demoCurve = useMemo(() => generateDemoLightCurve(4.18, 0.0045, 110), []);

  const columns: Array<DataTableColumn<ExoplanetRecord>> = useMemo(
    () => [
      {
        key: 'targetId',
        header: 'Target ID (Demo)',
        sortable: true,
        sortValue: (r) => r.targetId,
        render: (r) => (
          <span className="font-mono font-medium text-blue-300">
            {r.targetId}
          </span>
        ),
      },
      {
        key: 'mission',
        header: 'Mission',
        sortable: true,
        sortValue: (r) => r.mission,
        render: (r) => <Badge variant="violet">{r.mission}</Badge>,
      },
      {
        key: 'orbitalPeriodDays',
        header: 'Period (d)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.orbitalPeriodDays,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.orbitalPeriodDays.toFixed(3)}
          </span>
        ),
      },
      {
        key: 'transitDepthPpm',
        header: 'Depth (ppm)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.transitDepthPpm,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.transitDepthPpm.toLocaleString()}
          </span>
        ),
      },
      {
        key: 'snr',
        header: 'SNR',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.snr,
        render: (r) => (
          <span className="font-mono tabular-nums">{r.snr.toFixed(1)}</span>
        ),
      },
      {
        key: 'disposition',
        header: 'Disposition',
        sortable: true,
        sortValue: (r) => r.disposition,
        render: (r) => (
          <Badge variant={DISPOSITION_BADGE[r.disposition]}>
            {r.disposition}
          </Badge>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Observatory Mission Control"
        title="Exoplanet Detection Dashboard"
        description="Unified workspace for photometric light curve inspection, Box Least Squares transit detection, and machine-learning candidate vetting."
        actions={
          <Link
            to="/light-curve"
            className="inline-flex items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-500/15 px-4 py-2 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25"
          >
            Open Light Curve Lab
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <DemoDataBanner />

      {/* KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Backend API Status"
          value={healthLoading ? '...' : health ? 'Online' : 'Offline'}
          unit={health ? `v${health.version}` : undefined}
          subtitle={
            health
              ? `Connected to ${health.service} (${health.environment})`
              : 'Start FastAPI at localhost:8000 for live telemetry'
          }
          icon={Server}
          accent="emerald"
          isDemo={false}
        />
        <StatCard
          label="Catalog Schema Rows"
          value={DEMO_EXOPLANET_RECORDS.length}
          unit="targets"
          subtitle="Synthetic placeholder entries for Explorer UI"
          icon={Database}
          accent="blue"
          isDemo
        />
        <StatCard
          label="Light Curve Samples"
          value={demoCurve.length}
          unit="cadences"
          subtitle="Deterministic demonstration waveform (BTJD)"
          icon={Activity}
          accent="cyan"
          isDemo
        />
        <StatCard
          label="ML Pipeline Readiness"
          value="3"
          unit="models"
          subtitle="XGBoost, Random Forest & Ensemble templates"
          icon={BrainCircuit}
          accent="violet"
          isDemo
        />
      </section>

      {/* Live FastAPI Health Check Panel */}
      <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">
              Live FastAPI Telemetry (<code className="font-mono text-xs text-blue-300">/api/health</code>)
            </h2>
            <Badge variant="emerald">Live Endpoint</Badge>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={healthLoading}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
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
            message="Could not reach the local FastAPI server. Make sure uvicorn is running on port 8000."
            details={healthError}
            onRetry={() => void refresh()}
          />
        ) : health ? (
          <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800/80 bg-[#050914] p-3">
              <dt className="text-slate-400">Service</dt>
              <dd className="mt-1 font-medium text-slate-100">{health.service}</dd>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-[#050914] p-3">
              <dt className="text-slate-400">Status</dt>
              <dd className="mt-1 font-mono font-semibold uppercase text-emerald-400">
                {health.status}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-[#050914] p-3">
              <dt className="text-slate-400">Environment</dt>
              <dd className="mt-1 font-mono text-slate-200">
                {health.environment}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-800/80 bg-[#050914] p-3">
              <dt className="text-slate-400">Last Verified (UTC)</dt>
              <dd className="mt-1 font-mono text-slate-200 tabular-nums">
                {new Date(health.timestamp).toLocaleTimeString()}
              </dd>
            </div>
          </dl>
        ) : null}
      </section>

      {/* Interactive Overview Charts */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ChartCard
            title="Synthetic Photometric Flux Preview"
            subtitle="Deterministic demonstration curve illustrating periodic transit dips prior to live MAST/Lightkurve integration."
            demoLabel="Synthetic Demo Signal"
            controls={
              <div className="inline-flex rounded-lg border border-slate-800 bg-[#050914] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setFluxMode('flattenedFlux')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    fluxMode === 'flattenedFlux'
                      ? 'bg-blue-500/20 text-blue-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Flattened
                </button>
                <button
                  type="button"
                  onClick={() => setFluxMode('rawFlux')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    fluxMode === 'rawFlux'
                      ? 'bg-violet-500/20 text-violet-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Raw Drift
                </button>
              </div>
            }
            footer="Hover points to inspect synthetic normalized flux and BJD timestamps. Open Light Curve Analysis for brush zoom and multi-series overlays."
          >
            <InteractiveLineChart
              data={demoCurve}
              xKey="timeBjd"
              xLabel="Time (Synthetic BJD)"
              yLabel="Relative Flux"
              yDomain={[0.992, 1.005]}
              height={280}
              referenceY={{ y: 1.0, label: 'Baseline 1.0' }}
              series={[
                {
                  dataKey: fluxMode,
                  name:
                    fluxMode === 'flattenedFlux'
                      ? 'Flattened Flux (Demo)'
                      : 'Raw SAP Flux (Demo)',
                  color: fluxMode === 'flattenedFlux' ? '#38bdf8' : '#a78bfa',
                  strokeWidth: 1.8,
                },
              ]}
            />
          </ChartCard>
        </div>

        <div className="xl:col-span-5">
          <ChartCard
            title="Planned Mission Ingestion Scope"
            subtitle="Illustrative target capacity breakdown across supported NASA photometry missions."
            demoLabel="Demonstration Counts"
            footer="Actual catalog counts will populate from PostgreSQL once NASA Exoplanet Archive & MAST ingestion is connected."
          >
            <InteractiveBarChart
              data={DEMO_MISSION_DISTRIBUTION}
              categoryKey="mission"
              valueKey="lightCurves"
              valueName="Demo Light Curves"
              height={280}
              colors={['#3b82f6', '#6366f1', '#8b5cf6']}
            />
          </ChartCard>
        </div>
      </section>

      {/* Quick Module Shortcuts */}
      <section className="grid gap-4 md:grid-cols-3">
        <Link
          to="/transit-detection"
          className="group rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 transition hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <Orbit className="h-5 w-5 text-blue-400" />
            <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-blue-300" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-white">
            Transit Detection (BLS)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Inspect periodogram SDE peaks, adjust search bounds, and examine
            phase-folded transit ingress profiles.
          </p>
        </Link>

        <Link
          to="/ml-analysis"
          className="group rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 transition hover:border-violet-500/40"
        >
          <div className="flex items-center justify-between">
            <BrainCircuit className="h-5 w-5 text-violet-400" />
            <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-violet-300" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-white">
            ML Vetting Diagnostics
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Compare XGBoost and Random Forest classifier templates, ROC curves,
            and tabular feature importance.
          </p>
        </Link>

        <Link
          to="/reports"
          className="group rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 transition hover:border-sky-500/40"
        >
          <div className="flex items-center justify-between">
            <Database className="h-5 w-5 text-sky-400" />
            <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-sky-300" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-white">
            Research Report Templates
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Review structured vetting sheets and light curve QA documentation
            blueprints ready for live runs.
          </p>
        </Link>
      </section>

      {/* Demonstration Catalog Preview Table */}
      <DataTable
        title="Demonstration Target Queue"
        subtitle="Click any placeholder row to inspect it inside Exoplanet Explorer."
        data={DEMO_EXOPLANET_RECORDS}
        columns={columns}
        rowKey={(row) => row.id}
        pageSize={5}
        searchPlaceholder="Filter demo targets or missions..."
        onRowClick={() => navigate('/explorer')}
      />
    </div>
  );
}
