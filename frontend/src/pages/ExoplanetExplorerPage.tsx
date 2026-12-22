import { Compass, Filter, Globe2, Sparkles, Thermometer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { InteractiveScatterChart } from '../components/charts/InteractiveScatterChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DemoBadge, DemoDataBanner } from '../components/ui/DemoDataBanner';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { DEMO_EXOPLANET_RECORDS } from '../data/demoData';
import type {
  DispositionStatus,
  ExoplanetRecord,
  MissionName,
} from '../types/astronomy';

const DISPOSITION_BADGE: Record<
  DispositionStatus,
  'emerald' | 'blue' | 'amber' | 'rose'
> = {
  Confirmed: 'emerald',
  Candidate: 'blue',
  'Under Review': 'amber',
  'False Positive': 'rose',
};

type ViewStateMode = 'normal' | 'loading' | 'error';

export function ExoplanetExplorerPage() {
  const [missionFilter, setMissionFilter] = useState<MissionName | 'All'>('All');
  const [dispositionFilter, setDispositionFilter] = useState<
    DispositionStatus | 'All'
  >('All');
  const [selectedRecord, setSelectedRecord] = useState<ExoplanetRecord>(
    DEMO_EXOPLANET_RECORDS[0]
  );
  const [viewMode, setViewMode] = useState<ViewStateMode>('normal');

  const filteredRecords = useMemo(() => {
    return DEMO_EXOPLANET_RECORDS.filter((record) => {
      if (missionFilter !== 'All' && record.mission !== missionFilter) {
        return false;
      }
      if (
        dispositionFilter !== 'All' &&
        record.disposition !== dispositionFilter
      ) {
        return false;
      }
      return true;
    });
  }, [missionFilter, dispositionFilter]);

  const scatterGroups = useMemo(
    () => [
      {
        name: 'Confirmed (Demo)',
        color: '#34d399',
        data: filteredRecords.filter((r) => r.disposition === 'Confirmed'),
      },
      {
        name: 'Candidate (Demo)',
        color: '#3b82f6',
        data: filteredRecords.filter((r) => r.disposition === 'Candidate'),
      },
      {
        name: 'Under Review (Demo)',
        color: '#fbbf24',
        data: filteredRecords.filter((r) => r.disposition === 'Under Review'),
      },
      {
        name: 'False Positive (Demo)',
        color: '#fb7185',
        data: filteredRecords.filter((r) => r.disposition === 'False Positive'),
      },
    ],
    [filteredRecords]
  );

  const columns: Array<DataTableColumn<ExoplanetRecord>> = useMemo(
    () => [
      {
        key: 'targetId',
        header: 'Target ID (Demo)',
        sortable: true,
        sortValue: (r) => r.targetId,
        render: (r) => (
          <div>
            <p className="font-mono font-medium text-blue-300">{r.targetId}</p>
            <p className="text-[11px] text-slate-400">{r.hostStar}</p>
          </div>
        ),
      },
      {
        key: 'mission',
        header: 'Mission',
        sortable: true,
        sortValue: (r) => r.mission,
        render: (r) => (
          <div className="space-y-0.5">
            <Badge variant="violet">{r.mission}</Badge>
            <p className="text-[10px] text-slate-500">{r.sectorOrQuarter}</p>
          </div>
        ),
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
        key: 'planetRadiusRe',
        header: 'Radius (R⊕)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.planetRadiusRe,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.planetRadiusRe.toFixed(2)}
          </span>
        ),
      },
      {
        key: 'equilibriumTempK',
        header: 'Teq (K)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.equilibriumTempK,
        render: (r) => (
          <span className="font-mono tabular-nums">{r.equilibriumTempK}</span>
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
        eyebrow="Catalog Browser"
        title="Exoplanet Explorer"
        description="Search, sort, and inspect multi-mission target parameters across Kepler, K2, and TESS catalog schemas."
        actions={
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-[#070c1a] p-1 text-[11px]">
            <span className="px-2 text-slate-500">UI State:</span>
            {(['normal', 'loading', 'error'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-2.5 py-1 capitalize transition ${
                  viewMode === mode
                    ? 'bg-blue-500/20 font-medium text-blue-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        }
      />

      <DemoDataBanner context="All target identifiers (DEMO-TIC / DEMO-KIC / DEMO-EPIC) and orbital parameters below are synthetic demonstration placeholders designed to validate catalog filtering, scatter plotting, and row inspection." />

      {/* Explorer KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Matching Targets"
          value={filteredRecords.length}
          unit={`/ ${DEMO_EXOPLANET_RECORDS.length}`}
          subtitle="Filtered synthetic catalog entries"
          icon={Globe2}
          accent="blue"
        />
        <StatCard
          label="Candidates & Confirmed"
          value={
            filteredRecords.filter(
              (r) =>
                r.disposition === 'Candidate' || r.disposition === 'Confirmed'
            ).length
          }
          subtitle="Demo dispositions passing basic vetting"
          icon={Sparkles}
          accent="emerald"
        />
        <StatCard
          label="Median Period"
          value={
            filteredRecords.length > 0
              ? (
                  filteredRecords.reduce(
                    (acc, r) => acc + r.orbitalPeriodDays,
                    0
                  ) / filteredRecords.length
                ).toFixed(2)
              : '—'
          }
          unit="days"
          subtitle="Mean orbital period across active filter"
          icon={Compass}
          accent="cyan"
        />
        <StatCard
          label="Median Teq"
          value={
            filteredRecords.length > 0
              ? Math.round(
                  filteredRecords.reduce(
                    (acc, r) => acc + r.equilibriumTempK,
                    0
                  ) / filteredRecords.length
                )
              : '—'
          }
          unit="K"
          subtitle="Illustrative equilibrium temperature"
          icon={Thermometer}
          accent="violet"
        />
      </section>

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <Filter className="h-3.5 w-3.5 text-blue-400" />
            Mission:
          </span>
          {(['All', 'TESS', 'Kepler', 'K2'] as const).map((mission) => (
            <button
              key={mission}
              type="button"
              onClick={() => setMissionFilter(mission)}
              className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                missionFilter === mission
                  ? 'border-blue-500/45 bg-blue-500/15 text-blue-200'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {mission}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-400">
            Disposition:
          </span>
          {(
            [
              'All',
              'Confirmed',
              'Candidate',
              'Under Review',
              'False Positive',
            ] as const
          ).map((disp) => (
            <button
              key={disp}
              type="button"
              onClick={() => setDispositionFilter(disp)}
              className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                dispositionFilter === disp
                  ? 'border-violet-500/45 bg-violet-500/15 text-violet-200'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {disp}
            </button>
          ))}
        </div>
      </section>

      {/* Scatter Plot + Selected Target Inspector */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <ChartCard
            title="Period–Radius Distribution Diagram"
            subtitle="Interactive scatter projection of demonstration orbital period (days) vs. planetary radius (Earth radii)."
            loading={viewMode === 'loading'}
            error={
              viewMode === 'error'
                ? 'Simulated catalog error state for UI verification. Switch UI State back to Normal or click Retry.'
                : null
            }
            onRetry={() => setViewMode('normal')}
            footer="Marker size reflects demonstration SNR. Hover markers to inspect synthetic parameter pairs."
          >
            <InteractiveScatterChart
              groups={scatterGroups}
              xKey="orbitalPeriodDays"
              yKey="planetRadiusRe"
              zKey="snr"
              xLabel="Orbital Period (days)"
              yLabel="Planet Radius (R⊕)"
              height={300}
            />
          </ChartCard>
        </div>

        <aside className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 xl:col-span-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-800/70 pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                  Selected Target Dossier
                </p>
                <h2 className="mt-0.5 font-mono text-lg font-semibold text-white">
                  {selectedRecord.targetId}
                </h2>
                <p className="text-xs text-slate-400">
                  {selectedRecord.hostStar}
                </p>
              </div>
              <DemoBadge label="Demo Row" />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="violet">{selectedRecord.mission}</Badge>
              <Badge variant={DISPOSITION_BADGE[selectedRecord.disposition]}>
                {selectedRecord.disposition}
              </Badge>
              <Badge variant="default">{selectedRecord.sectorOrQuarter}</Badge>
            </div>

            <dl className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Orbital Period</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                  {selectedRecord.orbitalPeriodDays.toFixed(3)} d
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Transit Duration</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                  {selectedRecord.transitDurationHrs.toFixed(2)} hr
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Transit Depth</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                  {selectedRecord.transitDepthPpm.toLocaleString()} ppm
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Stellar Magnitude</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                  {selectedRecord.stellarMag.toFixed(2)} mag
                </dd>
              </div>
            </dl>

            <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Demo Classifier Confidence</span>
                <span className="font-mono font-semibold text-blue-300 tabular-nums">
                  {(selectedRecord.confidenceScore * 100).toFixed(0)}%
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
                  style={{ width: `${selectedRecord.confidenceScore * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800/70 pt-4">
            <Link
              to="/light-curve"
              className="flex-1 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3 py-2 text-center text-xs font-medium text-blue-100 transition hover:bg-blue-500/25"
            >
              Inspect Light Curve
            </Link>
            <Link
              to="/transit-detection"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-center text-xs font-medium text-slate-200 transition hover:bg-slate-800"
            >
              Run BLS View
            </Link>
          </div>
        </aside>
      </section>

      {/* Catalog Data Table */}
      <DataTable
        title="Target Parameter Catalog"
        subtitle="Click a row to populate the target dossier above. Supports sorting, filtering, and pagination."
        data={filteredRecords}
        columns={columns}
        rowKey={(row) => row.id}
        selectedRowKey={selectedRecord.id}
        onRowClick={(row) => setSelectedRecord(row)}
        loading={viewMode === 'loading'}
        error={
          viewMode === 'error'
            ? 'Simulated table load failure for UI testing. Click Retry to restore demonstration records.'
            : null
        }
        onRetry={() => setViewMode('normal')}
        searchPlaceholder="Search ID, host star, sector..."
      />
    </div>
  );
}
