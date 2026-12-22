import {
  Activity,
  Clock,
  FileCode2,
  Layers,
  RefreshCw,
  Sliders,
  Waves,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  InteractiveLineChart,
  type LineSeriesConfig,
} from '../components/charts/InteractiveLineChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { PageHeader } from '../components/ui/PageHeader';
import { SearchInput } from '../components/ui/SearchInput';
import { StatCard } from '../components/ui/StatCard';
import { extractApiErrorMessage, fetchLightCurve } from '../services/api';
import type { NasaLightCurveResponse } from '../types/api';

const QUICK_TARGETS = [
  { label: 'Kepler-10', query: 'Kepler-10' },
  { label: 'TOI-201', query: 'TOI-201' },
  { label: 'TOI-700', query: 'TOI-700' },
  { label: 'KIC 11904151', query: 'KIC 11904151' },
];

export function LightCurveAnalysisPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTarget = searchParams.get('target') || 'Kepler-10';

  const [targetInput, setTargetInput] = useState(initialTarget);
  const [activeTarget, setActiveTarget] = useState(initialTarget);
  const [observationIndex, setObservationIndex] = useState(0);
  const [windowLength, setWindowLength] = useState(101);
  const [sigmaClip, setSigmaClip] = useState(5.0);

  const [showFlattened, setShowFlattened] = useState(true);
  const [showPdcsap, setShowPdcsap] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const [response, setResponse] = useState<NasaLightCurveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLightCurve = useCallback(
    async (target: string, obsIdx: number, winLen: number, sig: number) => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchLightCurve(target, {
          observation_index: obsIdx,
          flatten: true,
          window_length: winLen,
          sigma: sig,
          max_points: 600,
        });
        setResponse(data);
      } catch (err) {
        setError(
          extractApiErrorMessage(
            err,
            'Unable to download or process light curve from NASA MAST.'
          )
        );
        setResponse(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadLightCurve(activeTarget, observationIndex, windowLength, sigmaClip);
  }, [activeTarget, observationIndex, windowLength, sigmaClip, loadLightCurve]);

  const handleSubmitTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = targetInput.trim();
    if (!trimmed) return;
    setObservationIndex(0);
    setActiveTarget(trimmed);
    setSearchParams({ target: trimmed });
  };

  const handleSelectQuickTarget = (query: string) => {
    setTargetInput(query);
    setObservationIndex(0);
    setActiveTarget(query);
    setSearchParams({ target: query });
  };

  const activeSeries: LineSeriesConfig[] = useMemo(() => {
    const list: LineSeriesConfig[] = [];
    const hasRaw = Boolean(
      response?.points.some((p) => p.raw_flux !== null)
    );
    if (showRaw && hasRaw) {
      list.push({
        dataKey: 'raw_flux',
        name: 'Raw SAP Flux',
        color: '#64748b',
        strokeWidth: 1.3,
        strokeDasharray: '4 3',
      });
    }
    if (showPdcsap) {
      list.push({
        dataKey: 'pdcsap_flux',
        name: 'PDCSAP Flux',
        color: '#8b5cf6',
        strokeWidth: 1.6,
      });
    }
    if (showFlattened || list.length === 0) {
      list.push({
        dataKey: 'flattened_flux',
        name: 'Flattened Normalized Flux',
        color: '#38bdf8',
        strokeWidth: 1.8,
      });
    }
    return list;
  }, [showFlattened, showPdcsap, showRaw, response]);

  const yDomain = useMemo<
    [number | 'auto', number | 'auto']
  >(() => {
    if (!response || response.points.length === 0) return [0.99, 1.01];
    const vals: number[] = [];
    for (const pt of response.points) {
      if (showFlattened && pt.flattened_flux !== null) vals.push(pt.flattened_flux);
      if (showPdcsap && pt.pdcsap_flux !== null) vals.push(pt.pdcsap_flux);
      if (showRaw && pt.raw_flux !== null) vals.push(pt.raw_flux);
    }
    if (vals.length === 0) return ['auto', 'auto'];
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max((max - min) * 0.12, 0.0005);
    return [Number((min - pad).toFixed(5)), Number((max + pad).toFixed(5))];
  }, [response, showFlattened, showPdcsap, showRaw]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live NASA MAST · Astropy FITS · Lightkurve"
        title="Light Curve Analysis"
        description="Download real Kepler, K2, and TESS FITS light curves from NASA MAST, inspect Astropy headers, and analyze SAP, PDCSAP, and Savitzky-Golay detrended flux."
        showDemoBadge={false}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="emerald">NASA MAST Live</Badge>
            <button
              type="button"
              onClick={() =>
                void loadLightCurve(
                  activeTarget,
                  observationIndex,
                  windowLength,
                  sigmaClip
                )
              }
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Reload FITS
            </button>
          </div>
        }
      />

      {/* Target Search & Observation Selector */}
      <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
        <div className="grid gap-4 lg:grid-cols-12">
          <form
            onSubmit={handleSubmitTarget}
            className="flex flex-col gap-2 sm:flex-row sm:items-end lg:col-span-6"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="mast-target-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Target Star / TIC / KIC ID
              </label>
              <SearchInput
                value={targetInput}
                onChange={setTargetInput}
                placeholder="e.g. Kepler-10, TOI-201, TIC 377780790, KIC 11904151"
                ariaLabel="MAST Target ID"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl border border-blue-500/40 bg-blue-500/15 px-4 py-2 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25 disabled:opacity-50"
            >
              Fetch MAST FITS
            </button>
          </form>

          <div className="space-y-1.5 lg:col-span-6">
            <label
              htmlFor="mast-observation-select"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Available MAST Observations ({response?.available_observations.length ?? 0})
            </label>
            <select
              id="mast-observation-select"
              value={observationIndex}
              disabled={loading || !response?.available_observations.length}
              onChange={(e) => setObservationIndex(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-800 bg-[#050914] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500/60 focus:outline-none disabled:opacity-50"
            >
              {(response?.available_observations ?? []).map((obs) => (
                <option key={obs.index} value={obs.index}>
                  #{obs.index + 1} · {obs.mission} · {obs.author ?? 'Pipeline'} (
                  {obs.exptime_sec ? `${obs.exptime_sec}s` : 'cadence'}
                  {obs.year ? `, ${obs.year}` : ''})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/70 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-500">Quick Targets:</span>
            {QUICK_TARGETS.map((preset) => (
              <button
                key={preset.query}
                type="button"
                onClick={() => handleSelectQuickTarget(preset.query)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                  activeTarget.toUpperCase() === preset.query.toUpperCase()
                    ? 'border-blue-500/45 bg-blue-500/15 text-blue-200'
                    : 'border-slate-800 bg-[#050914] text-slate-400 hover:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFlattened((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                showFlattened
                  ? 'border-sky-500/45 bg-sky-500/15 text-sky-200'
                  : 'border-slate-800 bg-[#050914] text-slate-400 hover:text-slate-200'
              }`}
            >
              Flattened
            </button>
            <button
              type="button"
              onClick={() => setShowPdcsap((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                showPdcsap
                  ? 'border-violet-500/45 bg-violet-500/15 text-violet-200'
                  : 'border-slate-800 bg-[#050914] text-slate-400 hover:text-slate-200'
              }`}
            >
              PDCSAP
            </button>
            <button
              type="button"
              onClick={() => setShowRaw((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                showRaw
                  ? 'border-slate-500/60 bg-slate-700/35 text-slate-100'
                  : 'border-slate-800 bg-[#050914] text-slate-400 hover:text-slate-200'
              }`}
            >
              Raw SAP
            </button>
          </div>
        </div>
      </section>

      {/* Telemetry Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Cadence"
          value={
            loading
              ? '...'
              : response?.stats.cadence_seconds !== null &&
                  response?.stats.cadence_seconds !== undefined
                ? `${response.stats.cadence_seconds}s`
                : '—'
          }
          subtitle={
            response?.fits_metadata.sector_or_quarter ??
            response?.fits_metadata.telescope ??
            'FITS sampling cadence'
          }
          icon={Clock}
          accent="blue"
          isDemo={false}
        />
        <StatCard
          label="Observation Baseline"
          value={
            loading
              ? '...'
              : response?.stats.baseline_days !== null &&
                  response?.stats.baseline_days !== undefined
                ? response.stats.baseline_days.toFixed(2)
                : '—'
          }
          unit="days"
          subtitle={response?.time_unit ?? 'Barycentric Julian Date'}
          icon={Waves}
          accent="cyan"
          isDemo={false}
        />
        <StatCard
          label="Valid Cadences"
          value={
            loading
              ? '...'
              : response
                ? response.stats.valid_cadences.toLocaleString()
                : '—'
          }
          subtitle={
            response
              ? `Removed ${response.stats.removed_nans} NaNs · ${response.stats.removed_outliers} outliers`
              : 'Post-cleaning photometric samples'
          }
          icon={Activity}
          accent="violet"
          isDemo={false}
        />
        <StatCard
          label="Photometric RMS"
          value={
            loading
              ? '...'
              : response?.stats.rms_ppm !== null &&
                  response?.stats.rms_ppm !== undefined
                ? Math.round(response.stats.rms_ppm).toLocaleString()
                : '—'
          }
          unit="ppm"
          subtitle="Robust MAD scatter on detrended flux"
          icon={Layers}
          accent="emerald"
          isDemo={false}
        />
      </section>

      {/* Main Interactive Light Curve Chart */}
      <ChartCard
        title={
          response
            ? `Photometric Time Series — ${response.fits_metadata.object_name || response.target_query}`
            : `Photometric Time Series — ${activeTarget}`
        }
        subtitle={
          response
            ? `FITS File: ${response.fits_metadata.filename} · Displayed ${response.stats.returned_points} of ${response.stats.valid_cadences.toLocaleString()} cadences`
            : 'Fetching real FITS telemetry from NASA MAST...'
        }
        isDemo={false}
        loading={loading}
        error={error}
        onRetry={() =>
          void loadLightCurve(
            activeTarget,
            observationIndex,
            windowLength,
            sigmaClip
          )
        }
        minHeight={360}
        footer={
          response
            ? `Source: ${response.source} | Time Axis: ${response.time_unit} | Drag brush handles below to zoom into individual transits.`
            : undefined
        }
      >
        <InteractiveLineChart
          data={response?.points ?? []}
          xKey="time"
          xLabel={response?.time_unit ?? 'Time'}
          yLabel="Normalized Flux"
          yDomain={yDomain}
          height={360}
          enableBrush
          referenceY={{ y: 1.0, label: 'Median 1.0' }}
          series={activeSeries}
        />
      </ChartCard>

      {/* Astropy FITS Header Metadata + Pipeline Controls */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
          <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-white">
                Astropy FITS Header Metadata
              </h2>
            </div>
            {response ? (
              <Badge variant="blue">
                {response.fits_metadata.hdu_count} HDUs
              </Badge>
            ) : null}
          </div>

          {response ? (
            <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Telescope / Instrument</dt>
                <dd className="mt-1 font-mono text-slate-100">
                  {response.fits_metadata.telescope ?? '—'} /{' '}
                  {response.fits_metadata.instrument ?? '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Sector / Quarter</dt>
                <dd className="mt-1 font-mono text-slate-100">
                  {response.fits_metadata.sector_or_quarter ?? '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Catalog ID</dt>
                <dd className="mt-1 font-mono text-blue-300">
                  {response.fits_metadata.tic_id ??
                    response.fits_metadata.kepler_id ??
                    '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Coordinates (RA, Dec)</dt>
                <dd className="mt-1 font-mono text-slate-200 tabular-nums">
                  {response.fits_metadata.ra_deg !== null &&
                  response.fits_metadata.dec_deg !== null
                    ? `${response.fits_metadata.ra_deg.toFixed(3)}°, ${response.fits_metadata.dec_deg.toFixed(3)}°`
                    : '—'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-4 text-xs text-slate-400">
              Load a MAST observation to inspect FITS Primary and Binary Table
              HDU headers.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
          <div className="flex items-center gap-2 border-b border-slate-800/70 pb-3">
            <Sliders className="h-4 w-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-white">
              Live Lightkurve Detrending Controls
            </h2>
          </div>

          <div className="mt-4 space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="savgol-window" className="text-slate-300">
                  Savitzky-Golay Window Length (odd cadences)
                </label>
                <span className="font-mono text-blue-300 tabular-nums">
                  {windowLength}
                </span>
              </div>
              <input
                id="savgol-window"
                type="range"
                min={31}
                max={301}
                step={20}
                value={windowLength}
                onChange={(e) => setWindowLength(Number(e.target.value))}
                className="mt-2 w-full accent-blue-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sigma-clip" className="text-slate-300">
                  Upper Sigma-Clipping Threshold
                </label>
                <span className="font-mono text-violet-300 tabular-nums">
                  {sigmaClip.toFixed(1)} σ
                </span>
              </div>
              <input
                id="sigma-clip"
                type="range"
                min={2.5}
                max={8.0}
                step={0.5}
                value={sigmaClip}
                onChange={(e) => setSigmaClip(Number(e.target.value))}
                className="mt-2 w-full accent-violet-500"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
