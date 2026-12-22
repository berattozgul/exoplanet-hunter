import {
  Activity,
  AlertTriangle,
  Check,
  Clock,
  Copy,
  FileCode2,
  Layers,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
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
import { extractApiErrorMessage, fetchLightCurve, saveAnalysisRecord } from '../services/api';
import type { NasaLightCurveResponse, UnusualVariation } from '../types/api';

interface TargetPreset {
  label: string;
  query: string;
  mission?: string;
  note: string;
}

const QUICK_TARGETS: TargetPreset[] = [
  {
    label: 'HAT-P-7 (Kepler)',
    query: 'KIC 10666592',
    mission: 'Kepler',
    note: 'Deep hot-Jupiter transits (P=2.20d)',
  },
  {
    label: 'Kepler-6 (Kepler)',
    query: 'KIC 10874614',
    mission: 'Kepler',
    note: 'Clear ~9,000 ppm transits (P=3.23d)',
  },
  {
    label: 'Kepler-10 (Kepler)',
    query: 'KIC 11904151',
    mission: 'Kepler',
    note: 'Rocky super-Earth host star',
  },
  {
    label: 'Kepler-8 (Kepler)',
    query: 'KIC 6922244',
    mission: 'Kepler',
    note: 'Hot Jupiter Kepler Quarter FITS',
  },
  {
    label: 'TOI-201 (TESS)',
    query: 'TOI-201',
    mission: 'TESS',
    note: 'Bright TESS SPOC 2-min cadence',
  },
];

type NormMethod = 'median' | 'mean' | 'ppm';
type DetrendMethod = 'savgol_iterative' | 'savgol' | 'rolling_median' | 'none';

export function LightCurveAnalysisPage() {
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTarget = searchParams.get('target') || 'KIC 10666592';
  const initialMission = searchParams.get('mission') || 'Kepler';

  const [targetInput, setTargetInput] = useState(initialTarget);
  const [activeTarget, setActiveTarget] = useState(initialTarget);
  const [activeMission, setActiveMission] = useState<string | undefined>(
    searchParams.get('target') ? searchParams.get('mission') || undefined : initialMission
  );
  const [observationIndex, setObservationIndex] = useState(0);

  // Scientific transformation parameters
  const [applyQualityMask, setApplyQualityMask] = useState(true);
  const [normMethod, setNormMethod] = useState<NormMethod>('median');
  const [detrendMethod, setDetrendMethod] =
    useState<DetrendMethod>('savgol_iterative');
  const [windowLength, setWindowLength] = useState(101);
  const [sigmaClip, setSigmaClip] = useState(5.0);

  // Plot trace toggles
  const [showDetrended, setShowDetrended] = useState(true);
  const [showPdcsap, setShowPdcsap] = useState(false);
  const [showTrend, setShowTrend] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [showVariations, setShowVariations] = useState(true);

  // Zoom focus when clicking a detected variation row
  const [focusedRange, setFocusedRange] = useState<[number, number] | null>(
    null
  );
  const [selectedVariationId, setSelectedVariationId] = useState<string | null>(
    null
  );
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [savingHistory, setSavingHistory] = useState(false);
  const [savedAnalysisId, setSavedAnalysisId] = useState<string | null>(null);

  const [response, setResponse] = useState<NasaLightCurveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLightCurve = useCallback(async () => {
    setLoading(true);
    setError(null);
    setFocusedRange(null);
    setSelectedVariationId(null);
    try {
      const data = await fetchLightCurve(activeTarget, {
        mission: activeMission,
        observation_index: observationIndex,
        apply_quality_mask: applyQualityMask,
        normalization_method: normMethod,
        detrend_method: detrendMethod,
        window_length: windowLength,
        sigma: sigmaClip,
        max_points: 1800,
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
  }, [
    activeTarget,
    activeMission,
    observationIndex,
    applyQualityMask,
    normMethod,
    detrendMethod,
    windowLength,
    sigmaClip,
  ]);

  useEffect(() => {
    void loadLightCurve();
  }, [loadLightCurve]);

  const handleSubmitTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = targetInput.trim();
    if (!trimmed) return;
    setObservationIndex(0);
    setActiveTarget(trimmed);
    setActiveMission(undefined);
    setSearchParams({ target: trimmed });
  };

  const handleSelectQuickTarget = (preset: TargetPreset) => {
    setTargetInput(preset.query);
    setObservationIndex(0);
    setActiveTarget(preset.query);
    setActiveMission(preset.mission);
    setSearchParams(
      preset.mission
        ? { target: preset.query, mission: preset.mission }
        : { target: preset.query }
    );
  };

  const handleFocusVariation = (variation: UnusualVariation) => {
    setSelectedVariationId(variation.id);
    const halfSpan = Math.max((variation.end_time - variation.start_time) * 3, 0.45);
    setFocusedRange([
      Number((variation.time - halfSpan).toFixed(4)),
      Number((variation.time + halfSpan).toFixed(4)),
    ]);
  };

  const handleCopyReproducibility = () => {
    if (!response) return;
    const payload = JSON.stringify(
      {
        target_query: response.target_query,
        source: response.source,
        fits_metadata: response.fits_metadata,
        reproducibility: response.reproducibility,
        quality_report: response.quality_report,
      },
      null,
      2
    );
    void navigator.clipboard?.writeText(payload);
    setCopiedSpec(true);
    notify({
      tone: 'info',
      title: 'Reproducibility Spec Copied',
      message: 'Copied FITS SHA-256 and transformation parameters to clipboard.',
    });
    setTimeout(() => setCopiedSpec(false), 1800);
  };

  const handleSaveToHistory = async () => {
    if (!response) return;
    setSavingHistory(true);
    try {
      const saved = await saveAnalysisRecord({
        analysis_type: 'light_curve',
        target_id: response.target_query,
        mission: response.fits_metadata.telescope,
        title: `Light Curve — ${response.fits_metadata.object_name || response.target_query} (${response.fits_metadata.sector_or_quarter || 'MAST'})`,
        processing_parameters: {
          apply_quality_mask: applyQualityMask,
          normalization_method: normMethod,
          detrend_method: detrendMethod,
          window_length: windowLength,
          sigma_clip: sigmaClip,
        },
        metrics: {
          retention_pct: response.quality_report.retention_pct,
          valid_cadences: response.quality_report.valid_cadences,
          pre_detrend_rms_ppm: response.quality_report.pre_detrend_rms_ppm,
          post_detrend_rms_ppm: response.quality_report.post_detrend_rms_ppm,
          detected_variations: response.unusual_variations.length,
        },
        results: {
          quality_report: response.quality_report,
          reproducibility: response.reproducibility,
        },
        raw_fits_filename: response.fits_metadata.filename,
        processed_points: response.points.map((p) => ({ ...p })),
      });
      setSavedAnalysisId(saved.analysis_id);
      notify({
        tone: 'success',
        title: 'Light Curve Analysis Saved',
        message: `Stored JSON + ${saved.processed_data_ref?.format.toUpperCase() || 'table'} (${saved.analysis_id}).`,
      });
      setTimeout(() => setSavedAnalysisId(null), 4000);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Failed to Save Analysis',
        message: extractApiErrorMessage(err),
      });
    } finally {
      setSavingHistory(false);
    }
  };

  // Build interactive Plotly light curve traces
  const lightCurveTraces = useMemo<PlotlyData[]>(() => {
    if (!response || response.points.length === 0) return [];
    const pts = response.points;
    const times = pts.map((p) => p.time);
    const traces: PlotlyData[] = [];

    if (showRaw && pts.some((p) => p.raw_flux !== null)) {
      traces.push({
        type: 'scattergl',
        mode: 'lines',
        name: 'Raw SAP Flux',
        x: times,
        y: pts.map((p) => p.raw_flux),
        line: { color: '#64748b', width: 1.1, dash: 'dot' },
        opacity: 0.75,
        hovertemplate: 'Time: %{x:.5f}<br>SAP: %{y:.6f}<extra>Raw SAP</extra>',
      });
    }

    if (showPdcsap) {
      traces.push({
        type: 'scattergl',
        mode: 'lines',
        name: 'PDCSAP Normalized',
        x: times,
        y: pts.map((p) => p.pdcsap_flux),
        line: { color: '#8b5cf6', width: 1.3 },
        opacity: 0.85,
        hovertemplate: 'Time: %{x:.5f}<br>PDCSAP: %{y:.6f}<extra>PDCSAP</extra>',
      });
    }

    if (showTrend && detrendMethod !== 'none') {
      traces.push({
        type: 'scattergl',
        mode: 'lines',
        name: 'Continuum Trend',
        x: times,
        y: pts.map((p) => p.trend_flux),
        line: { color: '#f59e0b', width: 1.8 },
        hovertemplate: 'Time: %{x:.5f}<br>Trend: %{y:.6f}<extra>Trend</extra>',
      });
    }

    if (showDetrended || traces.length === 0) {
      traces.push({
        type: 'scattergl',
        mode: 'lines+markers',
        name:
          detrendMethod === 'none'
            ? 'Normalized Flux'
            : 'Detrended Flux (Transit-Preserving)',
        x: times,
        y: pts.map((p) => p.flattened_flux),
        line: { color: '#38bdf8', width: 1.3 },
        marker: { size: 3, color: '#38bdf8', opacity: 0.8 },
        hovertemplate:
          'Time: %{x:.5f}<br>Flux: %{y:.6f}<extra>Detrended</extra>',
      });
    }

    if (showVariations && response.unusual_variations.length > 0) {
      const baseline = normMethod === 'ppm' ? 0 : 1;
      const astro = response.unusual_variations.filter(
        (v) => v.classification === 'Astronomical Signal Candidate'
      );
      const noise = response.unusual_variations.filter(
        (v) => v.classification !== 'Astronomical Signal Candidate'
      );

      if (astro.length > 0) {
        traces.push({
          type: 'scatter',
          mode: 'markers',
          name: 'Astronomical Signal Candidate',
          x: astro.map((v) => v.time),
          y: astro.map((v) => {
            const delta =
              normMethod === 'ppm'
                ? v.amplitude_ppm
                : v.amplitude_ppm / 1_000_000;
            return v.direction === 'dip' ? baseline - delta : baseline + delta;
          }),
          text: astro.map(
            (v) =>
              `${v.subtype} (${v.significance_sigma}σ, ${v.amplitude_ppm} ppm, ${v.duration_hrs} hr)`
          ),
          marker: {
            symbol: 'triangle-down',
            size: 11,
            color: '#34d399',
            line: { color: '#022c22', width: 1 },
          },
          hovertemplate:
            '<b>%{text}</b><br>Time: %{x:.5f}<extra>Astronomical Candidate</extra>',
        });
      }

      if (noise.length > 0) {
        traces.push({
          type: 'scatter',
          mode: 'markers',
          name: 'Instrumental / Noise Artifact',
          x: noise.map((v) => v.time),
          y: noise.map((v) => {
            const delta =
              normMethod === 'ppm'
                ? v.amplitude_ppm
                : v.amplitude_ppm / 1_000_000;
            return v.direction === 'dip' ? baseline - delta : baseline + delta;
          }),
          text: noise.map(
            (v) => `${v.subtype} (${v.significance_sigma}σ, ${v.amplitude_ppm} ppm)`
          ),
          marker: {
            symbol: 'x',
            size: 10,
            color: '#fb7185',
            line: { color: '#4c0519', width: 1 },
          },
          hovertemplate:
            '<b>%{text}</b><br>Time: %{x:.5f}<extra>Instrumental Artifact</extra>',
        });
      }
    }

    return traces;
  }, [
    response,
    showRaw,
    showPdcsap,
    showTrend,
    showDetrended,
    showVariations,
    detrendMethod,
    normMethod,
  ]);

  const lightCurveLayout = useMemo<PlotlyLayout>(
    () => ({
      xaxis: {
        title: { text: response?.time_unit || 'Time (BKJD / BTJD)', standoff: 10 },
        gridcolor: 'rgba(148,163,184,0.1)',
        zerolinecolor: 'rgba(148,163,184,0.2)',
        showspikes: true,
        spikecolor: 'rgba(56,189,248,0.45)',
        spikethickness: 1,
        rangeslider: {
          visible: true,
          bgcolor: '#050914',
          bordercolor: '#1e293b',
          thickness: 0.08,
        },
        range: focusedRange ?? undefined,
      },
      yaxis: {
        title: { text: response?.flux_unit || 'Normalized Flux', standoff: 10 },
        gridcolor: 'rgba(148,163,184,0.1)',
        zerolinecolor: 'rgba(148,163,184,0.2)',
        showspikes: true,
        spikecolor: 'rgba(139,92,246,0.4)',
        spikethickness: 1,
        autorange: true,
      },
      shapes: [
        {
          type: 'line',
          xref: 'paper',
          x0: 0,
          x1: 1,
          y0: normMethod === 'ppm' ? 0 : 1.0,
          y1: normMethod === 'ppm' ? 0 : 1.0,
          line: { color: 'rgba(148,163,184,0.35)', width: 1, dash: 'dash' },
        },
      ],
    }),
    [response?.time_unit, response?.flux_unit, focusedRange, normMethod]
  );

  const histogramTraces = useMemo<PlotlyData[]>(() => {
    if (!response || response.flux_histogram.length === 0) return [];
    return [
      {
        type: 'bar',
        name: 'Detrended Flux Residuals',
        x: response.flux_histogram.map((b) => b.bin_center_ppm),
        y: response.flux_histogram.map((b) => b.count),
        marker: {
          color: response.flux_histogram.map((b) =>
            b.bin_center_ppm < -(response.stats.rms_ppm ?? 500) * 3
              ? '#34d399'
              : '#6366f1'
          ),
          opacity: 0.85,
        },
        hovertemplate:
          'Residual: %{x:.1f} ppm<br>Cadences: %{y}<extra></extra>',
      },
    ];
  }, [response]);

  const histogramLayout = useMemo<PlotlyLayout>(
    () => ({
      margin: { t: 14, r: 16, b: 44, l: 54 },
      showlegend: false,
      xaxis: {
        title: { text: 'Residual Flux Deviation (ppm)', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
      },
      yaxis: {
        title: { text: 'Cadence Count', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
      },
    }),
    []
  );

  const variationColumns: Array<DataTableColumn<UnusualVariation>> = useMemo(
    () => [
      {
        key: 'time',
        header: 'Timestamp',
        sortable: true,
        sortValue: (v) => v.time,
        render: (v) => (
          <span className="font-mono font-medium text-blue-300 tabular-nums">
            {v.time.toFixed(4)}
          </span>
        ),
      },
      {
        key: 'classification',
        header: 'Classification',
        sortable: true,
        sortValue: (v) => v.classification,
        render: (v) => (
          <Badge
            variant={
              v.classification === 'Astronomical Signal Candidate'
                ? 'emerald'
                : 'rose'
            }
          >
            {v.classification === 'Astronomical Signal Candidate'
              ? 'Astronomical Candidate'
              : 'Instrumental / Noise'}
          </Badge>
        ),
      },
      {
        key: 'subtype',
        header: 'Signature',
        sortable: true,
        sortValue: (v) => v.subtype,
        render: (v) => <span className="text-slate-200">{v.subtype}</span>,
      },
      {
        key: 'amplitude_ppm',
        header: 'Amplitude (ppm)',
        align: 'right',
        sortable: true,
        sortValue: (v) => v.amplitude_ppm,
        render: (v) => (
          <span className="font-mono tabular-nums">
            {v.direction === 'dip' ? '-' : '+'}
            {Math.round(v.amplitude_ppm).toLocaleString()}
          </span>
        ),
      },
      {
        key: 'significance_sigma',
        header: 'Significance',
        align: 'right',
        sortable: true,
        sortValue: (v) => v.significance_sigma,
        render: (v) => (
          <span className="font-mono text-violet-300 tabular-nums">
            {v.significance_sigma.toFixed(1)}σ
          </span>
        ),
      },
      {
        key: 'duration_hrs',
        header: 'Duration',
        align: 'right',
        sortable: true,
        sortValue: (v) => v.duration_hrs,
        render: (v) => (
          <span className="font-mono tabular-nums">
            {v.duration_hrs.toFixed(2)} hr ({v.cadence_count} pts)
          </span>
        ),
      },
      {
        key: 'rationale',
        header: 'Diagnostic Rationale',
        render: (v) => (
          <p className="max-w-sm whitespace-normal text-[11px] leading-snug text-slate-400">
            {v.rationale}
          </p>
        ),
      },
    ],
    []
  );

  const astroCount = useMemo(
    () =>
      response?.unusual_variations.filter(
        (v) => v.classification === 'Astronomical Signal Candidate'
      ).length ?? 0,
    [response]
  );

  const noiseCount = useMemo(
    () =>
      response?.unusual_variations.filter(
        (v) => v.classification !== 'Astronomical Signal Candidate'
      ).length ?? 0,
    [response]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 4 · Real Kepler & TESS Photometry · Interactive Plotly"
        title="Light Curve Analysis"
        description="Analyze real stellar brightness variations from NASA MAST FITS observations with QUALITY bitmask cleaning, reproducible normalization, transit-preserving detrending, and signal vs. noise diagnostics."
        showDemoBadge={false}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="emerald">Real NASA FITS</Badge>
            <button
              type="button"
              onClick={() => void handleSaveToHistory()}
              disabled={loading || savingHistory || !response}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25 disabled:opacity-50"
            >
              {savedAnalysisId ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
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
              onClick={() => void loadLightCurve()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Re-run Analysis
            </button>
          </div>
        }
      />

      {/* Target Search, Kepler Presets & Observation Selector */}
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
                Kepler KIC / TESS TIC / Star Name
              </label>
              <SearchInput
                value={targetInput}
                onChange={setTargetInput}
                placeholder="e.g. KIC 10666592, Kepler-10, KIC 10874614, TOI-201"
                ariaLabel="Astronomical Target ID"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl border border-blue-500/40 bg-blue-500/15 px-4 py-2 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25 disabled:opacity-50"
            >
              Load FITS
            </button>
          </form>

          <div className="space-y-1.5 lg:col-span-6">
            <label
              htmlFor="mast-observation-select"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Observation Quarter / Sector ({response?.available_observations.length ?? 0} available)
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

        {/* Real Kepler & TESS Preset Pills */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-3">
          <span className="text-[11px] font-medium text-slate-400">
            Real NASA Targets:
          </span>
          {QUICK_TARGETS.map((preset) => (
            <button
              key={preset.query}
              type="button"
              title={preset.note}
              onClick={() => handleSelectQuickTarget(preset)}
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
      </section>

      {/* Photometry Telemetry KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Valid Retention"
          value={
            loading
              ? '...'
              : response
                ? `${response.quality_report.retention_pct.toFixed(1)}%`
                : '—'
          }
          subtitle={
            response
              ? `${response.quality_report.valid_cadences.toLocaleString()} / ${response.quality_report.total_raw_cadences.toLocaleString()} cadences`
              : 'Post-cleaning cadence retention'
          }
          icon={ShieldCheck}
          accent="emerald"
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
          subtitle={
            response
              ? `${response.fits_metadata.sector_or_quarter ?? response.fits_metadata.telescope} · ${response.stats.cadence_seconds ?? '—'}s`
              : 'Barycentric Julian Date window'
          }
          icon={Clock}
          accent="blue"
          isDemo={false}
        />
        <StatCard
          label="Detrended RMS"
          value={
            loading
              ? '...'
              : response?.quality_report.post_detrend_rms_ppm !== null &&
                  response?.quality_report.post_detrend_rms_ppm !== undefined
                ? Math.round(
                    response.quality_report.post_detrend_rms_ppm
                  ).toLocaleString()
                : '—'
          }
          unit="ppm"
          subtitle={
            response?.quality_report.pre_detrend_rms_ppm !== null &&
            response?.quality_report.pre_detrend_rms_ppm !== undefined
              ? `Pre-detrend: ${Math.round(response.quality_report.pre_detrend_rms_ppm).toLocaleString()} ppm`
              : 'Robust MAD scatter'
          }
          icon={Layers}
          accent="cyan"
          isDemo={false}
        />
        <StatCard
          label="Detected Variations"
          value={loading ? '...' : response?.unusual_variations.length ?? 0}
          unit="events"
          subtitle={
            response
              ? `${astroCount} astro candidates · ${noiseCount} noise artifacts`
              : 'Signal vs. noise classification'
          }
          icon={Sparkles}
          accent="violet"
          isDemo={false}
        />
      </section>

      {/* Main Interactive Plotly Light Curve Visualization */}
      <ChartCard
        title={
          response
            ? `Interactive Plotly Light Curve — ${response.fits_metadata.object_name || response.target_query}`
            : `Interactive Plotly Light Curve — ${activeTarget}`
        }
        subtitle={
          response
            ? `${response.fits_metadata.filename} · ${response.fits_metadata.sector_or_quarter ?? response.fits_metadata.telescope} · Scroll to zoom, drag to box-zoom, double-click to reset.`
            : 'Downloading and analyzing real NASA FITS photometry...'
        }
        isDemo={false}
        loading={loading}
        error={error}
        onRetry={() => void loadLightCurve()}
        minHeight={430}
        controls={
          <div className="flex flex-wrap items-center gap-1.5">
            {focusedRange ? (
              <button
                type="button"
                onClick={() => {
                  setFocusedRange(null);
                  setSelectedVariationId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/25"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Zoom
              </button>
            ) : null}
            {(
              [
                ['Detrended', showDetrended, setShowDetrended, 'sky'],
                ['PDCSAP', showPdcsap, setShowPdcsap, 'violet'],
                ['Trend', showTrend, setShowTrend, 'amber'],
                ['Raw SAP', showRaw, setShowRaw, 'slate'],
                ['Anomalies', showVariations, setShowVariations, 'emerald'],
              ] as const
            ).map(([label, active, setter]) => (
              <button
                key={label}
                type="button"
                onClick={() => setter(!active)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-blue-500/45 bg-blue-500/15 text-blue-100'
                    : 'border-slate-800 bg-[#050914] text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
        footer={
          response
            ? `Green ▼ triangles indicate multi-cadence coherent astronomical signal candidates; red ✕ markers indicate isolated single-cadence or gap-edge instrumental artifacts.`
            : undefined
        }
      >
        <PlotlyChart
          data={lightCurveTraces}
          layout={lightCurveLayout}
          height={430}
        />
      </ChartCard>

      {/* Scientific Transformation Controls + Residual Histogram */}
      <section className="grid gap-6 xl:grid-cols-12">
        {/* Left: Scientific Controls & Explanations */}
        <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-blue-400" />
              <h2 className="text-sm font-semibold text-white">
                Scientific Transformations (Reproducible Pipeline)
              </h2>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={applyQualityMask}
                onChange={(e) => setApplyQualityMask(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 accent-blue-500"
              />
              Filter QUALITY != 0
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="norm-method"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Normalization Method
              </label>
              <select
                id="norm-method"
                value={normMethod}
                onChange={(e) => setNormMethod(e.target.value as NormMethod)}
                className="w-full rounded-xl border border-slate-800 bg-[#050914] px-3 py-2 text-xs text-slate-100 focus:border-blue-500/60 focus:outline-none"
              >
                <option value="median">Median Normalization (Recommended)</option>
                <option value="mean">Mean Normalization</option>
                <option value="ppm">Relative Deviation (ppm)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="detrend-method"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
              >
                Detrending Algorithm
              </label>
              <select
                id="detrend-method"
                value={detrendMethod}
                onChange={(e) =>
                  setDetrendMethod(e.target.value as DetrendMethod)
                }
                className="w-full rounded-xl border border-slate-800 bg-[#050914] px-3 py-2 text-xs text-slate-100 focus:border-blue-500/60 focus:outline-none"
              >
                <option value="savgol_iterative">
                  Iterative Transit-Masked Savitzky-Golay (Preserves Dips)
                </option>
                <option value="savgol">Standard Savitzky-Golay</option>
                <option value="rolling_median">Robust Rolling Median</option>
                <option value="none">None (Normalized PDCSAP Only)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="savgol-window" className="text-slate-300">
                  Detrending Window (cadences)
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
                disabled={detrendMethod === 'none'}
                onChange={(e) => setWindowLength(Number(e.target.value))}
                className="mt-2 w-full accent-blue-500 disabled:opacity-40"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sigma-clip" className="text-slate-300">
                  Upper Cosmic-Ray Sigma Clip
                </label>
                <span className="font-mono text-violet-300 tabular-nums">
                  +{sigmaClip.toFixed(1)}σ (dips protected)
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

          {response ? (
            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <div className="rounded-xl border border-blue-500/20 bg-[#050914] p-3.5 text-xs">
                <p className="font-semibold text-blue-300">
                  Normalization Rationale ({response.reproducibility.normalization_method})
                </p>
                <p className="mt-1 leading-relaxed text-slate-400">
                  {response.reproducibility.normalization_explanation}
                </p>
              </div>
              <div className="rounded-xl border border-violet-500/20 bg-[#050914] p-3.5 text-xs">
                <p className="font-semibold text-violet-300">
                  Detrending Rationale ({response.reproducibility.detrend_method})
                </p>
                <p className="mt-1 leading-relaxed text-slate-400">
                  {response.reproducibility.detrend_explanation}
                </p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Right: Residual Distribution Histogram (Plotly) */}
        <div className="xl:col-span-5">
          <ChartCard
            title="Residual Flux Distribution (Plotly)"
            subtitle="Symmetric core reflects photometric noise; green left-tail marks deep transit dips."
            isDemo={false}
            loading={loading}
            error={error}
            onRetry={() => void loadLightCurve()}
            minHeight={270}
            footer="Residuals computed in parts-per-million relative to post-detrended median."
          >
            <PlotlyChart
              data={histogramTraces}
              layout={histogramLayout}
              height={270}
            />
          </ChartCard>
        </div>
      </section>

      {/* Data Quality Report + Reproducibility & FITS Header Metadata */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
          <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white">
                Data Quality & Cleaning Report
              </h2>
            </div>
            {response ? (
              <Badge variant="emerald">
                {response.quality_report.retention_pct.toFixed(1)}% Retained
              </Badge>
            ) : null}
          </div>

          {response ? (
            <div className="mt-4 space-y-4">
              <dl className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                  <dt className="text-slate-400">Raw Cadences</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-white tabular-nums">
                    {response.quality_report.total_raw_cadences.toLocaleString()}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                  <dt className="text-slate-400">QUALITY Flagged</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-amber-300 tabular-nums">
                    {response.quality_report.quality_flagged_cadences.toLocaleString()}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                  <dt className="text-slate-400">Missing (NaN/Inf)</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-slate-200 tabular-nums">
                    {response.quality_report.nan_or_inf_cadences.toLocaleString()}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                  <dt className="text-slate-400">Outliers Clipped</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-rose-300 tabular-nums">
                    {response.quality_report.sigma_clipped_outliers.toLocaleString()}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                  <dt className="text-slate-400">Downlink Gaps</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-slate-200 tabular-nums">
                    {response.quality_report.large_gap_count}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                  <dt className="text-slate-400">Noise Reduction</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-emerald-300 tabular-nums">
                    {response.quality_report.noise_reduction_pct !== null
                      ? `${response.quality_report.noise_reduction_pct.toFixed(1)}%`
                      : '—'}
                  </dd>
                </div>
              </dl>

              {Object.keys(response.quality_report.quality_flag_breakdown)
                .length > 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Kepler / TESS QUALITY Bitmask Breakdown
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(
                      response.quality_report.quality_flag_breakdown
                    ).map(([label, count]) => (
                      <Badge key={label} variant="amber">
                        {label}: {count}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-400">
              Load an observation to inspect quality flag statistics.
            </p>
          )}
        </div>

        {/* Reproducibility & Astropy FITS Provenance */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
          <div className="flex items-center justify-between border-b border-slate-800/70 pb-3">
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-white">
                Reproducibility & Astropy FITS Provenance
              </h2>
            </div>
            {response ? (
              <button
                type="button"
                onClick={handleCopyReproducibility}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-800"
              >
                {copiedSpec ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    Copied JSON
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy Spec
                  </>
                )}
              </button>
            ) : null}
          </div>

          {response ? (
            <div className="mt-4 space-y-3 text-xs">
              <dl className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                  <dt className="text-slate-400">Telescope / Instrument</dt>
                  <dd className="mt-1 font-mono text-slate-100">
                    {response.fits_metadata.telescope ?? '—'} /{' '}
                    {response.fits_metadata.instrument ?? '—'}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                  <dt className="text-slate-400">Catalog ID & HDUs</dt>
                  <dd className="mt-1 font-mono text-blue-300">
                    {response.fits_metadata.kepler_id ??
                      response.fits_metadata.tic_id ??
                      '—'}{' '}
                    ({response.fits_metadata.hdu_count} HDUs)
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <p className="text-[11px] text-slate-400">FITS File SHA-256 Checksum</p>
                <p className="mt-1 truncate font-mono text-[11px] text-slate-200">
                  {response.reproducibility.fits_sha256 ?? 'Unavailable'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {Object.entries(response.reproducibility.software_versions).map(
                  ([lib, ver]) => (
                    <Badge key={lib} variant="default">
                      {lib} {ver}
                    </Badge>
                  )
                )}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-400">
              Reproducible pipeline parameters and FITS checksums appear after
              loading an observation.
            </p>
          )}
        </div>
      </section>

      {/* Unusual Brightness Variations Table */}
      <DataTable
        title="Detected Brightness Variations (Signal vs. Noise Diagnostics)"
        subtitle="Click any detected event to zoom the interactive Plotly chart directly onto that timestamp window."
        data={response?.unusual_variations ?? []}
        columns={variationColumns}
        rowKey={(v) => v.id}
        selectedRowKey={selectedVariationId}
        onRowClick={handleFocusVariation}
        isDemo={false}
        loading={loading}
        error={error}
        onRetry={() => void loadLightCurve()}
        emptyMessage="No >3.5σ brightness variations detected in this quarter under current parameters."
        searchPlaceholder="Filter by signature, classification, or rationale..."
        toolbarExtras={
          <div className="hidden items-center gap-1.5 sm:flex">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-[11px] text-slate-400">
              Click row to zoom Plotly view
            </span>
          </div>
        }
      />
    </div>
  );
}
