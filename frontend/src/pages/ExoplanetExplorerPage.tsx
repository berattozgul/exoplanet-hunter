import {
  Compass,
  Filter,
  Globe2,
  RefreshCw,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { InteractiveScatterChart } from '../components/charts/InteractiveScatterChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { SearchInput } from '../components/ui/SearchInput';
import { StatCard } from '../components/ui/StatCard';
import { extractApiErrorMessage, fetchTargets } from '../services/api';
import type { NasaTargetSummary } from '../types/api';

type MissionFilter = 'All' | 'TESS' | 'Kepler' | 'K2';

export function ExoplanetExplorerPage() {
  const [missionFilter, setMissionFilter] = useState<MissionFilter>('All');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [targets, setTargets] = useState<NasaTargetSummary[]>([]);
  const [cachedFlag, setCachedFlag] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] =
    useState<NasaTargetSummary | null>(null);

  const loadTargets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchTargets({
        mission: missionFilter === 'All' ? undefined : missionFilter,
        search: appliedSearch.trim() || undefined,
        limit: 40,
      });
      setTargets(response.targets);
      setCachedFlag(response.cached);
      setSelectedRecord((prev) => {
        if (prev && response.targets.some((t) => t.target_id === prev.target_id)) {
          return prev;
        }
        return response.targets[0] ?? null;
      });
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Unable to fetch targets from NASA Exoplanet Archive.'
        )
      );
      setTargets([]);
      setSelectedRecord(null);
    } finally {
      setLoading(false);
    }
  }, [missionFilter, appliedSearch]);

  useEffect(() => {
    void loadTargets();
  }, [loadTargets]);

  const scatterGroups = useMemo(() => {
    const withCoords = targets.filter(
      (t) =>
        t.orbital_period_days !== null &&
        t.planet_radius_re !== null &&
        t.orbital_period_days > 0 &&
        t.orbital_period_days <= 400
    );
    return [
      {
        name: 'TESS',
        color: '#38bdf8',
        data: withCoords.filter((t) => t.mission === 'TESS'),
      },
      {
        name: 'Kepler',
        color: '#8b5cf6',
        data: withCoords.filter((t) => t.mission === 'Kepler'),
      },
      {
        name: 'K2 / Other',
        color: '#34d399',
        data: withCoords.filter(
          (t) => t.mission !== 'TESS' && t.mission !== 'Kepler'
        ),
      },
    ].filter((g) => g.data.length > 0);
  }, [targets]);

  const medianPeriod = useMemo(() => {
    const vals = targets
      .map((t) => t.orbital_period_days)
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);
    if (vals.length === 0) return '—';
    return vals[Math.floor(vals.length / 2)].toFixed(2);
  }, [targets]);

  const medianTeq = useMemo(() => {
    const vals = targets
      .map((t) => t.equilibrium_temp_k)
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);
    if (vals.length === 0) return '—';
    return Math.round(vals[Math.floor(vals.length / 2)]);
  }, [targets]);

  const columns: Array<DataTableColumn<NasaTargetSummary>> = useMemo(
    () => [
      {
        key: 'planet_name',
        header: 'Planet / Target',
        sortable: true,
        sortValue: (r) => r.planet_name,
        render: (r) => (
          <div>
            <p className="font-mono font-medium text-blue-300">
              {r.planet_name}
            </p>
            <p className="text-[11px] text-slate-400">
              {r.host_star}
              {r.tic_id ? ` · ${r.tic_id}` : ''}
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
          <div className="space-y-0.5">
            <Badge variant={r.mission === 'TESS' ? 'blue' : 'violet'}>
              {r.mission}
            </Badge>
            {r.discovery_year ? (
              <p className="font-mono text-[10px] text-slate-500">
                {r.discovery_year}
              </p>
            ) : null}
          </div>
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
        key: 'tess_mag',
        header: 'TESS Mag',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.tess_mag ?? 99,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.tess_mag !== null ? r.tess_mag.toFixed(2) : '—'}
          </span>
        ),
      },
      {
        key: 'equilibrium_temp_k',
        header: 'Teq (K)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.equilibrium_temp_k ?? -1,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.equilibrium_temp_k !== null
              ? Math.round(r.equilibrium_temp_k)
              : '—'}
          </span>
        ),
      },
    ],
    []
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live NASA Exoplanet Archive (pscomppars)"
        title="Exoplanet Explorer"
        description="Search and inspect confirmed transiting exoplanets directly from the NASA Exoplanet Archive TAP API across TESS, Kepler, and K2."
        showDemoBadge={false}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="emerald">
              NASA TAP Live {cachedFlag ? '· Cached' : ''}
            </Badge>
            <button
              type="button"
              onClick={() => void loadTargets()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        }
      />

      {/* Live KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Retrieved Targets"
          value={loading ? '...' : targets.length}
          unit="planets"
          subtitle="Live NASA Exoplanet Archive records"
          icon={Globe2}
          accent="blue"
          isDemo={false}
        />
        <StatCard
          label="With TIC Identifier"
          value={loading ? '...' : targets.filter((t) => Boolean(t.tic_id)).length}
          subtitle="Ready for direct MAST light curve download"
          icon={Sparkles}
          accent="emerald"
          isDemo={false}
        />
        <StatCard
          label="Median Period"
          value={loading ? '...' : medianPeriod}
          unit="days"
          subtitle="Across currently loaded NASA targets"
          icon={Compass}
          accent="cyan"
          isDemo={false}
        />
        <StatCard
          label="Median Teq"
          value={loading ? '...' : medianTeq}
          unit="K"
          subtitle="Published composite equilibrium temperature"
          icon={Thermometer}
          accent="violet"
          isDemo={false}
        />
      </section>

      {/* NASA Query & Mission Filters */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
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
              className={`rounded-lg border px-3 py-1 text-xs transition ${
                missionFilter === mission
                  ? 'border-blue-500/45 bg-blue-500/15 text-blue-200'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {mission}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="flex w-full items-center gap-2 lg:w-auto"
        >
          <SearchInput
            value={searchInput}
            onChange={(val) => {
              setSearchInput(val);
              if (val === '') setAppliedSearch('');
            }}
            placeholder="Query NASA archive (e.g. Kepler-10, TOI-700)..."
            ariaLabel="Search NASA Exoplanet Archive"
            className="w-full lg:w-72"
          />
          <button
            type="submit"
            disabled={loading}
            className="shrink-0 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3.5 py-2 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25 disabled:opacity-50"
          >
            Search
          </button>
        </form>
      </section>

      {/* Scatter Plot + Selected Target Dossier */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <ChartCard
            title="Period–Radius Distribution (NASA pscomppars)"
            subtitle="Real orbital period (days) vs. planetary radius (R⊕) for retrieved transiting exoplanets."
            isDemo={false}
            loading={loading}
            error={error}
            onRetry={() => void loadTargets()}
            footer="Source: NASA Exoplanet Archive Planetary Systems Composite Parameters (pscomppars)."
          >
            <InteractiveScatterChart
              groups={scatterGroups}
              xKey="orbital_period_days"
              yKey="planet_radius_re"
              xLabel="Orbital Period (days)"
              yLabel="Planet Radius (R⊕)"
              height={300}
            />
          </ChartCard>
        </div>

        <aside className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 xl:col-span-4">
          {selectedRecord ? (
            <>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-800/70 pb-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                      Selected Target Dossier
                    </p>
                    <h2 className="mt-0.5 font-mono text-lg font-semibold text-white">
                      {selectedRecord.planet_name}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Host: {selectedRecord.host_star}
                      {selectedRecord.tic_id
                        ? ` · ${selectedRecord.tic_id}`
                        : ''}
                    </p>
                  </div>
                  <Badge variant="emerald">NASA Live</Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="violet">{selectedRecord.mission}</Badge>
                  {selectedRecord.discovery_year ? (
                    <Badge variant="default">
                      Discovered {selectedRecord.discovery_year}
                    </Badge>
                  ) : null}
                  {selectedRecord.distance_pc !== null ? (
                    <Badge variant="blue">
                      {selectedRecord.distance_pc.toFixed(1)} pc
                    </Badge>
                  ) : null}
                </div>

                <dl className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                    <dt className="text-slate-400">Orbital Period</dt>
                    <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                      {selectedRecord.orbital_period_days !== null
                        ? `${selectedRecord.orbital_period_days.toFixed(3)} d`
                        : '—'}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                    <dt className="text-slate-400">Transit Duration</dt>
                    <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                      {selectedRecord.transit_duration_hrs !== null
                        ? `${selectedRecord.transit_duration_hrs.toFixed(2)} hr`
                        : '—'}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                    <dt className="text-slate-400">Transit Depth</dt>
                    <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                      {selectedRecord.transit_depth_ppm !== null
                        ? `${Math.round(selectedRecord.transit_depth_ppm).toLocaleString()} ppm`
                        : '—'}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                    <dt className="text-slate-400">Host Teff</dt>
                    <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                      {selectedRecord.stellar_teff_k !== null
                        ? `${Math.round(selectedRecord.stellar_teff_k)} K`
                        : '—'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800/70 pt-4">
                <Link
                  to={`/light-curve?target=${encodeURIComponent(
                    selectedRecord.tic_id || selectedRecord.host_star
                  )}`}
                  className="flex-1 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3 py-2 text-center text-xs font-medium text-blue-100 transition hover:bg-blue-500/25"
                >
                  Light Curve
                </Link>
                <Link
                  to={`/transit-detection?target=${encodeURIComponent(
                    selectedRecord.tic_id || selectedRecord.host_star
                  )}&catalog=${encodeURIComponent(selectedRecord.host_star)}`}
                  className="flex-1 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-2 text-center text-xs font-medium text-violet-100 transition hover:bg-violet-500/25"
                >
                  Run BLS Search
                </Link>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400">
              Select a target row from the NASA Exoplanet Archive table to
              inspect its physical parameters.
            </p>
          )}
        </aside>
      </section>

      {/* Catalog Data Table */}
      <DataTable
        title="NASA Exoplanet Archive Catalog"
        subtitle="Click any row to inspect stellar/planetary parameters or launch its MAST light curve."
        data={targets}
        columns={columns}
        rowKey={(row) => row.target_id}
        selectedRowKey={selectedRecord?.target_id ?? null}
        onRowClick={(row) => setSelectedRecord(row)}
        isDemo={false}
        loading={loading}
        error={error}
        onRetry={() => void loadTargets()}
        searchPlaceholder="Filter loaded rows locally..."
      />
    </div>
  );
}
