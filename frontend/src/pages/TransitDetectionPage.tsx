import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Gauge,
  Info,
  Orbit,
  RadioTower,
  RefreshCw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import type { PlotlyData, PlotlyLayout } from 'plotly.js-dist-min';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PlotlyChart } from '../components/charts/PlotlyChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { SearchInput } from '../components/ui/SearchInput';
import { StatCard } from '../components/ui/StatCard';
import { useToast } from '../components/ui/ToastProvider';
import {
  extractApiErrorMessage,
  fetchTransitDetection,
  saveAnalysisRecord,
} from '../services/api';
import type {
  BlsPeakCandidate,
  DetectedTransitEvent,
  TransitDetectionResponse,
} from '../types/api';

interface BlsPreset {
  label: string;
  query: string;
  catalogName: string;
  mission: string;
  minP: number;
  maxP: number;
}

const BLS_PRESETS: BlsPreset[] = [
  {
    label: 'HAT-P-7 (Kepler)',
    query: 'KIC 10666592',
    catalogName: 'HAT-P-7',
    mission: 'Kepler',
    minP: 1.0,
    maxP: 10.0,
  },
  {
    label: 'Kepler-6 (Kepler)',
    query: 'KIC 10874614',
    catalogName: 'Kepler-6',
    mission: 'Kepler',
    minP: 1.0,
    maxP: 12.0,
  },
  {
    label: 'Kepler-8 (Kepler)',
    query: 'KIC 6922244',
    catalogName: 'Kepler-8',
    mission: 'Kepler',
    minP: 1.0,
    maxP: 12.0,
  },
  {
    label: 'Kepler-10 (Kepler)',
    query: 'KIC 11904151',
    catalogName: 'Kepler-10',
    mission: 'Kepler',
    minP: 0.5,
    maxP: 8.0,
  },
  {
    label: 'TOI-201 (TESS)',
    query: 'TOI-201',
    catalogName: 'TOI-201',
    mission: 'TESS',
    minP: 1.0,
    maxP: 14.0,
  },
];

export function TransitDetectionPage() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTarget = searchParams.get('target') || 'KIC 10666592';
  const initialCatalog =
    searchParams.get('catalog') ||
    (initialTarget === 'KIC 10666592' ? 'HAT-P-7' : undefined);
  const initialMission =
    searchParams.get('mission') ||
    (initialTarget === 'KIC 10666592' ? 'Kepler' : undefined);

  const [targetInput, setTargetInput] = useState(initialTarget);
  const [activeTarget, setActiveTarget] = useState(initialTarget);
  const [catalogName, setCatalogName] = useState<string | undefined>(
    initialCatalog
  );
  const [activeMission, setActiveMission] = useState<string | undefined>(
    initialMission
  );
  const [observationIndex, setObservationIndex] = useState<number | undefined>(
    undefined
  );

  // BLS search parameters
  const [minPeriod, setMinPeriod] = useState(1.0);
  const [maxPeriod, setMaxPeriod] = useState(10.0);
  const [sdeThreshold, setSdeThreshold] = useState(7.0);
  const [phaseZoomed, setPhaseZoomed] = useState(true);

  const [response, setResponse] = useState<TransitDetectionResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingHistory, setSavingHistory] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const runDetection = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTransitDetection(activeTarget, {
        mission: activeMission,
        observation_index: observationIndex,
        min_period: minPeriod,
        max_period: maxPeriod,
        sde_threshold: sdeThreshold,
        catalog_name: catalogName,
        detrend_method: 'savgol_iterative',
      });
      setResponse(data);
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Unable to complete Astropy Box Least Squares transit detection.'
        )
      );
      setResponse(null);
    } finally {
      setLoading(false);
    }
  }, [
    activeTarget,
    activeMission,
    observationIndex,
    minPeriod,
    maxPeriod,
    sdeThreshold,
    catalogName,
  ]);

  useEffect(() => {
    void runDetection();
  }, [runDetection]);

  const handleSubmitTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = targetInput.trim();
    if (!trimmed) return;
    setObservationIndex(undefined);
    setActiveTarget(trimmed);
    setActiveMission(undefined);
    setCatalogName(trimmed);
    setSearchParams({ target: trimmed });
  };

  const handleSelectPreset = (preset: BlsPreset) => {
    setTargetInput(preset.query);
    setObservationIndex(undefined);
    setActiveTarget(preset.query);
    setActiveMission(preset.mission);
    setCatalogName(preset.catalogName);
    setMinPeriod(preset.minP);
    setMaxPeriod(preset.maxP);
    setSearchParams({
      target: preset.query,
      mission: preset.mission,
      catalog: preset.catalogName,
    });
  };

  const handleSaveTransit = async () => {
    if (!response) return;
    setSavingHistory(true);
    try {
      const saved = await saveAnalysisRecord({
        analysis_type: 'transit_detection',
        target_id: response.target_query,
        mission: response.fits_metadata.telescope,
        title: `BLS Transit — ${response.catalog_comparison.planet_name || response.target_query} (P=${response.detected_period_days.toFixed(3)}d)`,
        processing_parameters: {
          min_period_days: response.min_period_days,
          max_period_days: response.max_period_days,
          sde_threshold: response.sde_threshold,
          detrend_method: response.detrend_method,
        },
        metrics: {
          detected_period_days: response.detected_period_days,
          transit_depth_ppm: response.transit_depth_ppm,
          transit_duration_hrs: response.transit_duration_hrs,
          sde: response.vetting.sde,
          transit_snr: response.vetting.transit_snr,
        },
        results: {
          vetting: response.vetting,
          catalog_comparison: response.catalog_comparison,
          top_peaks: response.top_peaks,
        },
        raw_fits_filename: response.fits_metadata.filename,
        processed_points: response.phase_folded.map((p) => ({ ...p })),
      });
      setSavedNotice(true);
      notify({
        tone: 'success',
        title: 'BLS Transit Analysis Saved',
        message: `Saved ${saved.analysis_id} with phase-folded Parquet data.`,
      });
      setTimeout(() => setSavedNotice(false), 3500);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Failed to Save BLS Result',
        message: extractApiErrorMessage(err),
      });
    } finally {
      setSavingHistory(false);
    }
  };

  // 1. Plotly BLS Periodogram traces
  const periodogramTraces = useMemo<PlotlyData[]>(() => {
    if (!response) return [];
    return [
      {
        type: 'scattergl',
        mode: 'lines',
        name: 'BLS Periodogram (SDE)',
        x: response.periodogram.map((p) => p.period_days),
        y: response.periodogram.map((p) => p.sde),
        line: { color: '#60a5fa', width: 1.6 },
        hovertemplate:
          'Period: %{x:.4f} d<br>SDE: %{y:.2f}<extra>Astropy BLS</extra>',
      },
      {
        type: 'scatter',
        mode: 'markers',
        name: `Peak (${response.detected_period_days.toFixed(4)} d)`,
        x: [response.detected_period_days],
        y: [response.vetting.sde],
        marker: {
          size: 10,
          color: '#a78bfa',
          symbol: 'diamond',
          line: { color: '#ffffff', width: 1 },
        },
        hovertemplate:
          '<b>Detected Peak</b><br>P = %{x:.5f} d<br>SDE = %{y:.2f}<extra></extra>',
      },
    ];
  }, [response]);

  const periodogramLayout = useMemo<PlotlyLayout>(() => {
    const shapes: Array<Record<string, unknown>> = [
      {
        type: 'line',
        xref: 'paper',
        x0: 0,
        x1: 1,
        y0: sdeThreshold,
        y1: sdeThreshold,
        line: { color: '#f59e0b', width: 1.3, dash: 'dash' },
      },
    ];
    const annotations: Array<Record<string, unknown>> = [
      {
        xref: 'paper',
        x: 0.99,
        y: sdeThreshold,
        xanchor: 'right',
        yanchor: 'bottom',
        text: `SDE Threshold (${sdeThreshold.toFixed(1)})`,
        showarrow: false,
        font: { size: 10, color: '#fbbf24' },
      },
    ];

    const catP = response?.catalog_comparison.catalog_period_days;
    if (
      catP &&
      response &&
      catP >= response.min_period_days &&
      catP <= response.max_period_days
    ) {
      shapes.push({
        type: 'line',
        yref: 'paper',
        x0: catP,
        x1: catP,
        y0: 0,
        y1: 1,
        line: { color: '#34d399', width: 1.5, dash: 'dot' },
      });
      annotations.push({
        yref: 'paper',
        x: catP,
        y: 0.97,
        xanchor: 'left',
        text: ` NASA Catalog (${catP.toFixed(3)} d)`,
        showarrow: false,
        font: { size: 10, color: '#34d399' },
      });
    }

    return {
      xaxis: {
        title: { text: 'Trial Orbital Period (days)', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
      },
      yaxis: {
        title: { text: 'BLS SDE', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
      },
      shapes,
      annotations,
    };
  }, [response, sdeThreshold]);

  // 2. Plotly Phase-Folded Transit traces
  const phaseTraces = useMemo<PlotlyData[]>(() => {
    if (!response) return [];
    return [
      {
        type: 'scattergl',
        mode: 'markers',
        name: 'Folded Cadences',
        x: response.phase_folded.map((p) => p.phase),
        y: response.phase_folded.map((p) => p.flux),
        marker: { size: 4, color: '#38bdf8', opacity: 0.45 },
        hovertemplate: 'Phase: %{x:.4f}<br>Flux: %{y:.6f}<extra>Cadence</extra>',
      },
      {
        type: 'scatter',
        mode: 'markers',
        name: 'Phase-Binned Median',
        x: response.phase_binned.map((b) => b.phase),
        y: response.phase_binned.map((b) => b.flux),
        marker: { size: 6, color: '#f8fafc' },
        hovertemplate:
          'Phase: %{x:.4f}<br>Binned Flux: %{y:.6f}<extra>Binned</extra>',
      },
      {
        type: 'scatter',
        mode: 'lines',
        name: 'Astropy BLS Box Model',
        x: response.phase_folded.map((p) => p.phase),
        y: response.phase_folded.map((p) => p.model_flux),
        line: { color: '#a78bfa', width: 2.4 },
        hovertemplate:
          'Phase: %{x:.4f}<br>BLS Model: %{y:.6f}<extra>BLS Box Fit</extra>',
      },
    ];
  }, [response]);

  const phaseLayout = useMemo<PlotlyLayout>(() => {
    const halfWindow = response
      ? Math.min(
          0.5,
          Math.max(
            0.09,
            (response.transit_duration_hrs / 24 / response.detected_period_days) *
              3.5
          )
        )
      : 0.15;

    return {
      xaxis: {
        title: { text: 'Orbital Phase (cycles, T₀ = 0.0)', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
        range: phaseZoomed ? [-halfWindow, halfWindow] : [-0.5, 0.5],
      },
      yaxis: {
        title: { text: 'Relative Flux', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
      },
    };
  }, [response, phaseZoomed]);

  // 3. Plotly Time-Series Light Curve with Periodic Transit Overlays
  const overlayTraces = useMemo<PlotlyData[]>(() => {
    if (!response) return [];
    const pts = response.light_curve_overlay;
    const inTr = pts.filter((p) => p.in_transit);
    return [
      {
        type: 'scattergl',
        mode: 'lines',
        name: 'Detrended Light Curve',
        x: pts.map((p) => p.time),
        y: pts.map((p) => p.flux),
        line: { color: '#38bdf8', width: 1.2 },
        opacity: 0.85,
        hovertemplate: 'Time: %{x:.4f}<br>Flux: %{y:.6f}<extra>Flux</extra>',
      },
      {
        type: 'scattergl',
        mode: 'lines',
        name: 'Periodic BLS Model',
        x: pts.map((p) => p.time),
        y: pts.map((p) => p.model_flux),
        line: { color: '#a78bfa', width: 1.8 },
        hovertemplate: 'Time: %{x:.4f}<br>Model: %{y:.6f}<extra>BLS Model</extra>',
      },
      {
        type: 'scatter',
        mode: 'markers',
        name: 'In-Transit Cadences',
        x: inTr.map((p) => p.time),
        y: inTr.map((p) => p.flux),
        marker: { size: 5, color: '#34d399' },
        hovertemplate:
          '<b>In-Transit</b><br>Time: %{x:.4f}<br>Flux: %{y:.6f}<extra></extra>',
      },
    ];
  }, [response]);

  const overlayLayout = useMemo<PlotlyLayout>(
    () => ({
      xaxis: {
        title: { text: response?.time_unit || 'Time (BKJD / BTJD)', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
        rangeslider: {
          visible: true,
          bgcolor: '#050914',
          bordercolor: '#1e293b',
          thickness: 0.09,
        },
      },
      yaxis: {
        title: { text: 'Detrended Relative Flux', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
      },
    }),
    [response?.time_unit]
  );

  const peakColumns: Array<DataTableColumn<BlsPeakCandidate>> = useMemo(
    () => [
      {
        key: 'rank',
        header: 'Rank',
        render: (r) => (
          <span className="font-mono text-slate-400">#{r.rank}</span>
        ),
      },
      {
        key: 'period_days',
        header: 'Period (d)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.period_days,
        render: (r) => (
          <span className="font-mono font-medium text-blue-300 tabular-nums">
            {r.period_days.toFixed(5)}
          </span>
        ),
      },
      {
        key: 'sde',
        header: 'SDE',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.sde,
        render: (r) => (
          <span className="font-mono text-violet-300 tabular-nums">
            {r.sde.toFixed(2)}
          </span>
        ),
      },
      {
        key: 'duration_hrs',
        header: 'Duration (hr)',
        align: 'right',
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.duration_hrs.toFixed(2)}
          </span>
        ),
      },
      {
        key: 'depth_ppm',
        header: 'Depth (ppm)',
        align: 'right',
        render: (r) => (
          <span className="font-mono tabular-nums">
            {Math.round(r.depth_ppm).toLocaleString()}
          </span>
        ),
      },
      {
        key: 'harmonic_relation',
        header: 'Relation',
        render: (r) =>
          r.rank === 1 ? (
            <Badge variant="emerald">Primary Peak</Badge>
          ) : r.harmonic_relation ? (
            <Badge variant="amber">{r.harmonic_relation}</Badge>
          ) : (
            <Badge variant="default">Independent</Badge>
          ),
      },
    ],
    []
  );

  const eventColumns: Array<DataTableColumn<DetectedTransitEvent>> = useMemo(
    () => [
      {
        key: 'transit_number',
        header: 'Transit #',
        sortable: true,
        sortValue: (r) => r.transit_number,
        render: (r) => (
          <span className="font-mono text-slate-300">T{r.transit_number}</span>
        ),
      },
      {
        key: 'epoch_time',
        header: 'Mid-Transit Epoch',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.epoch_time,
        render: (r) => (
          <span className="font-mono text-blue-300 tabular-nums">
            {r.epoch_time.toFixed(4)}
          </span>
        ),
      },
      {
        key: 'parity',
        header: 'Parity',
        render: (r) => (
          <Badge variant={r.parity === 'odd' ? 'blue' : 'violet'}>
            {r.parity}
          </Badge>
        ),
      },
      {
        key: 'in_transit_points',
        header: 'Cadences',
        align: 'right',
        render: (r) => (
          <span className="font-mono tabular-nums">{r.in_transit_points}</span>
        ),
      },
      {
        key: 'observed_depth_ppm',
        header: 'Local Depth (ppm)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.observed_depth_ppm ?? -1,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.observed_depth_ppm !== null
              ? Math.round(r.observed_depth_ppm).toLocaleString()
              : '—'}
          </span>
        ),
      },
    ],
    []
  );

  const vettingBadgeVariant =
    response?.vetting.vetting_status === 'Candidate Signal'
      ? 'emerald'
      : response?.vetting.vetting_status === 'Needs Review'
        ? 'amber'
        : 'rose';

  const comparisonBadgeVariant =
    response?.catalog_comparison.assessment === 'Strong Period Match'
      ? 'emerald'
      : response?.catalog_comparison.assessment.startsWith('Harmonic')
        ? 'amber'
        : 'default';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 5 · Astropy Box Least Squares (BLS) · NASA Cross-Match"
        title="Transit Detection Engine"
        description="Search real NASA Kepler & TESS light curves for periodic exoplanet transits using Astropy BoxLeastSquares, inspect phase-folded dips, and benchmark detections against the NASA Exoplanet Archive."
        showDemoBadge={false}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {response ? (
              <Badge variant={vettingBadgeVariant}>
                {response.vetting.vetting_status}
              </Badge>
            ) : (
              <Badge variant="blue">Astropy BLS Live</Badge>
            )}
            <button
              type="button"
              onClick={() => void handleSaveTransit()}
              disabled={loading || savingHistory || !response}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25 disabled:opacity-50"
            >
              {savedNotice ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                  Saved
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  {savingHistory ? 'Saving...' : 'Save to History'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void runDetection()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Re-run BLS
            </button>
          </div>
        }
      />

      {/* Target, Observation & BLS Grid Controls */}
      <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
        <div className="grid gap-4 lg:grid-cols-12">
          <form
            onSubmit={handleSubmitTarget}
            className="flex flex-col gap-2 sm:flex-row sm:items-end lg:col-span-6"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="bls-target-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Target Star / KIC / TIC ID
              </label>
              <SearchInput
                value={targetInput}
                onChange={setTargetInput}
                placeholder="e.g. KIC 10666592, Kepler-6, Kepler-8, TOI-201"
                ariaLabel="BLS Target ID"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl border border-blue-500/40 bg-blue-500/15 px-4 py-2 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25 disabled:opacity-50"
            >
              Run BLS
            </button>
          </form>

          <div className="space-y-1.5 lg:col-span-6">
            <label
              htmlFor="bls-obs-select"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Quarter / Sector ({response?.available_observations.length ?? 0} available)
            </label>
            <select
              id="bls-obs-select"
              value={observationIndex ?? ''}
              disabled={loading || !response?.available_observations.length}
              onChange={(e) =>
                setObservationIndex(
                  e.target.value === '' ? undefined : Number(e.target.value)
                )
              }
              className="w-full rounded-xl border border-slate-800 bg-[#050914] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500/60 focus:outline-none disabled:opacity-50"
            >
              <option value="">Auto (Full Science Quarter / Sector)</option>
              {(response?.available_observations ?? []).map((obs) => (
                <option key={obs.index} value={obs.index}>
                  #{obs.index + 1} · {obs.mission} · {obs.author ?? 'Pipeline'} (
                  {obs.exptime_sec ? `${obs.exptime_sec}s` : 'cadence'})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-3">
          <span className="text-[11px] font-medium text-slate-400">
            Verified Kepler & TESS Targets:
          </span>
          {BLS_PRESETS.map((preset) => (
            <button
              key={preset.query}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                activeTarget.toUpperCase() === preset.query.toUpperCase()
                  ? 'border-blue-500/45 bg-blue-500/15 text-blue-200'
                  : 'border-slate-800 bg-[#050914] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 border-t border-slate-800/70 pt-4 md:grid-cols-3">
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="bls-min-p" className="text-slate-300">
                Min Search Period
              </label>
              <span className="font-mono text-blue-300 tabular-nums">
                {minPeriod.toFixed(1)} d
              </span>
            </div>
            <input
              id="bls-min-p"
              type="range"
              min={0.5}
              max={4.0}
              step={0.5}
              value={minPeriod}
              onChange={(e) => setMinPeriod(Number(e.target.value))}
              className="mt-2 w-full accent-blue-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="bls-max-p" className="text-slate-300">
                Max Search Period
              </label>
              <span className="font-mono text-blue-300 tabular-nums">
                {maxPeriod.toFixed(1)} d
              </span>
            </div>
            <input
              id="bls-max-p"
              type="range"
              min={5.0}
              max={30.0}
              step={1.0}
              value={maxPeriod}
              onChange={(e) => setMaxPeriod(Number(e.target.value))}
              className="mt-2 w-full accent-blue-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="bls-sde-th" className="text-slate-300">
                SDE Detection Threshold
              </label>
              <span className="font-mono text-violet-300 tabular-nums">
                {sdeThreshold.toFixed(1)}
              </span>
            </div>
            <input
              id="bls-sde-th"
              type="range"
              min={4.0}
              max={14.0}
              step={0.5}
              value={sdeThreshold}
              onChange={(e) => setSdeThreshold(Number(e.target.value))}
              className="mt-2 w-full accent-violet-500"
            />
          </div>
        </div>
      </section>

      {/* Primary BLS Parameter Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Detected Period"
          value={loading ? '...' : response ? response.detected_period_days.toFixed(4) : '—'}
          unit="days"
          subtitle={
            response
              ? `Epoch T₀ = ${response.transit_epoch.toFixed(3)} · ${response.vetting.transit_count} transits`
              : 'Astropy BLS periodogram peak'
          }
          icon={Orbit}
          accent="blue"
          isDemo={false}
        />
        <StatCard
          label="Transit Depth"
          value={
            loading
              ? '...'
              : response
                ? Math.round(response.transit_depth_ppm).toLocaleString()
                : '—'
          }
          unit="ppm"
          subtitle={
            response?.depth_err_ppm
              ? `± ${response.depth_err_ppm.toFixed(1)} ppm (${(response.transit_depth_ppm / 10000).toFixed(3)}%)`
              : 'Estimated box-model dip depth'
          }
          icon={Gauge}
          accent="cyan"
          isDemo={false}
        />
        <StatCard
          label="Transit Duration"
          value={loading ? '...' : response ? response.transit_duration_hrs.toFixed(2) : '—'}
          unit="hours"
          subtitle={
            response
              ? `${response.vetting.in_transit_cadences} in-transit cadences (${response.baseline_days.toFixed(1)} d baseline)`
              : 'Best-fit box width'
          }
          icon={Clock}
          accent="emerald"
          isDemo={false}
        />
        <StatCard
          label="SDE / Transit SNR"
          value={loading ? '...' : response ? response.vetting.sde.toFixed(1) : '—'}
          unit={response ? `SNR ${response.vetting.transit_snr.toFixed(1)}` : undefined}
          subtitle={
            response
              ? `Odd-Even: ${response.vetting.odd_even_sigma !== null ? `${response.vetting.odd_even_sigma.toFixed(2)}σ` : '—'} · ${response.vetting.vetting_status}`
              : 'Signal Detection Efficiency'
          }
          icon={RadioTower}
          accent="violet"
          isDemo={false}
        />
      </section>

      {/* NASA Exoplanet Archive Catalog Comparison Card */}
      {response ? (
        <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-3">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white">
                NASA Exoplanet Archive Cross-Match
                {response.catalog_comparison.planet_name
                  ? ` — ${response.catalog_comparison.planet_name}`
                  : ''}
              </h2>
            </div>
            <Badge variant={comparisonBadgeVariant}>
              {response.catalog_comparison.assessment}
            </Badge>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-300">
            {response.catalog_comparison.notes}
          </p>

          {response.catalog_comparison.matched ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3.5 text-xs">
                <p className="text-slate-400">Orbital Period (days)</p>
                <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-blue-300">
                    BLS: {response.catalog_comparison.detected_period_days.toFixed(4)}
                  </span>
                  <span className="text-emerald-300">
                    NASA:{' '}
                    {response.catalog_comparison.catalog_period_days !== null
                      ? response.catalog_comparison.catalog_period_days.toFixed(4)
                      : '—'}
                  </span>
                </div>
                {response.catalog_comparison.period_diff_pct !== null ? (
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Difference: {response.catalog_comparison.period_diff_pct > 0 ? '+' : ''}
                    {response.catalog_comparison.period_diff_pct.toFixed(2)}%
                  </p>
                ) : null}
              </div>

              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3.5 text-xs">
                <p className="text-slate-400">Transit Duration (hours)</p>
                <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-blue-300">
                    BLS: {response.catalog_comparison.detected_duration_hrs.toFixed(2)}
                  </span>
                  <span className="text-emerald-300">
                    NASA:{' '}
                    {response.catalog_comparison.catalog_duration_hrs !== null
                      ? response.catalog_comparison.catalog_duration_hrs.toFixed(2)
                      : '—'}
                  </span>
                </div>
                {response.catalog_comparison.duration_diff_pct !== null ? (
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Difference: {response.catalog_comparison.duration_diff_pct > 0 ? '+' : ''}
                    {response.catalog_comparison.duration_diff_pct.toFixed(1)}%
                  </p>
                ) : null}
              </div>

              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3.5 text-xs">
                <p className="text-slate-400">Transit Depth (ppm)</p>
                <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-blue-300">
                    BLS: {Math.round(response.catalog_comparison.detected_depth_ppm).toLocaleString()}
                  </span>
                  <span className="text-emerald-300">
                    NASA:{' '}
                    {response.catalog_comparison.catalog_depth_ppm !== null
                      ? Math.round(response.catalog_comparison.catalog_depth_ppm).toLocaleString()
                      : '—'}
                  </span>
                </div>
                {response.catalog_comparison.depth_diff_pct !== null ? (
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Difference: {response.catalog_comparison.depth_diff_pct > 0 ? '+' : ''}
                    {response.catalog_comparison.depth_diff_pct.toFixed(1)}%
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Plotly BLS Periodogram + Phase-Folded Transit */}
      <section className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          title="Astropy BLS Periodogram"
          subtitle={
            response
              ? `${response.fits_metadata.filename} (${response.fits_metadata.sector_or_quarter ?? response.fits_metadata.telescope}) · Period grid ${response.min_period_days}–${response.max_period_days} d.`
              : 'Computing Astropy Box Least Squares periodogram...'
          }
          isDemo={false}
          loading={loading}
          error={error}
          onRetry={() => void runDetection()}
          minHeight={340}
          footer="Dashed amber line shows SDE threshold; dotted emerald line marks published NASA catalog period when matched."
        >
          <PlotlyChart
            data={periodogramTraces}
            layout={periodogramLayout}
            height={340}
          />
        </ChartCard>

        <ChartCard
          title="Phase-Folded Transit Light Curve"
          subtitle={
            response
              ? `Folded at P = ${response.detected_period_days.toFixed(5)} d, T₀ = ${response.transit_epoch.toFixed(4)} with Astropy BLS box fit.`
              : 'Folding cadences onto detected orbital phase...'
          }
          isDemo={false}
          loading={loading}
          error={error}
          onRetry={() => void runDetection()}
          minHeight={340}
          controls={
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#050914] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPhaseZoomed(true)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  phaseZoomed
                    ? 'bg-blue-500/20 text-blue-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Zoom Transit
              </button>
              <button
                type="button"
                onClick={() => setPhaseZoomed(false)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  !phaseZoomed
                    ? 'bg-blue-500/20 text-blue-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Full Orbit
              </button>
            </div>
          }
          footer="Cyan dots: real cadences; white markers: phase-binned medians; violet curve: Astropy BLS box model."
        >
          <PlotlyChart data={phaseTraces} layout={phaseLayout} height={340} />
        </ChartCard>
      </section>

      {/* Periodic Transits Overlay on Time-Series */}
      <ChartCard
        title="Detected Periodic Transit Events on Detrended Light Curve"
        subtitle="Emerald markers highlight in-transit cadences across the entire observation window; drag range slider to inspect individual transits."
        isDemo={false}
        loading={loading}
        error={error}
        onRetry={() => void runDetection()}
        minHeight={340}
      >
        <PlotlyChart data={overlayTraces} layout={overlayLayout} height={340} />
      </ChartCard>

      {/* Vetting Diagnostics & Scientific Limitations */}
      {response ? (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
            <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-violet-400" />
                <h2 className="text-sm font-semibold text-white">
                  False-Positive Vetting Diagnostics
                </h2>
              </div>
              <Badge variant={vettingBadgeVariant}>
                {response.vetting.vetting_status}
              </Badge>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Odd Transit Depth</dt>
                <dd className="mt-1 font-mono text-slate-100 tabular-nums">
                  {response.vetting.odd_depth_ppm !== null
                    ? `${Math.round(response.vetting.odd_depth_ppm).toLocaleString()} ppm`
                    : '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Even Transit Depth</dt>
                <dd className="mt-1 font-mono text-slate-100 tabular-nums">
                  {response.vetting.even_depth_ppm !== null
                    ? `${Math.round(response.vetting.even_depth_ppm).toLocaleString()} ppm`
                    : '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Odd–Even Discrepancy</dt>
                <dd className="mt-1 font-mono text-slate-100 tabular-nums">
                  {response.vetting.odd_even_sigma !== null
                    ? `${response.vetting.odd_even_sigma.toFixed(2)}σ`
                    : '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Phase 0.5 Secondary Dip</dt>
                <dd className="mt-1 font-mono text-slate-100 tabular-nums">
                  {response.vetting.secondary_depth_ppm !== null
                    ? `${Math.round(response.vetting.secondary_depth_ppm).toLocaleString()} ppm`
                    : '—'}
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-2">
              {response.vetting.flags.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  No major odd-even or eclipsing-binary warning flags triggered in
                  this quarter.
                </div>
              ) : (
                response.vetting.flags.map((flag) => (
                  <div
                    key={flag}
                    className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/8 px-3 py-2 text-xs text-amber-200"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>{flag}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
            <div className="flex items-center gap-2 border-b border-slate-800/70 pb-3">
              <Info className="h-4 w-4 text-blue-400" />
              <h2 className="text-sm font-semibold text-white">
                Documented BLS Limitations & Caveats
              </h2>
            </div>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-300">
              {response.limitations.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Top Periodogram Peaks + Detected Transit Epochs */}
      <section className="grid gap-6 xl:grid-cols-2">
        <DataTable
          title="Top BLS Periodogram Peaks"
          subtitle="Distinct period candidates ranked by SNR power, with harmonic alias flags."
          data={response?.top_peaks ?? []}
          columns={peakColumns}
          rowKey={(row) => `peak-${row.rank}`}
          isDemo={false}
          searchable={false}
          loading={loading}
          error={error}
          onRetry={() => void runDetection()}
        />

        <DataTable
          title="Individual Transit Epochs"
          subtitle="Periodic transit windows observed within this FITS baseline."
          data={response?.transit_events ?? []}
          columns={eventColumns}
          rowKey={(row) => `tr-${row.transit_number}`}
          isDemo={false}
          pageSize={6}
          loading={loading}
          error={error}
          onRetry={() => void runDetection()}
          searchPlaceholder="Filter by epoch or parity..."
        />
      </section>
    </div>
  );
}
