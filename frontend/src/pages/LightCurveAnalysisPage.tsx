import { Activity, Clock, Layers, Sliders, Waves } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  InteractiveLineChart,
  type LineSeriesConfig,
} from '../components/charts/InteractiveLineChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DemoDataBanner } from '../components/ui/DemoDataBanner';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { generateDemoLightCurve } from '../data/demoData';

interface DemoTargetPreset {
  id: string;
  label: string;
  mission: string;
  cadence: string;
  periodDays: number;
  depth: number;
}

const DEMO_PRESETS: DemoTargetPreset[] = [
  {
    id: 'DEMO-TIC-00104',
    label: 'DEMO-TIC-00104 (Short-Period Synthetic)',
    mission: 'TESS · Sector 14 (Demo)',
    cadence: '120s (2-min)',
    periodDays: 4.18,
    depth: 0.0046,
  },
  {
    id: 'DEMO-KIC-00219',
    label: 'DEMO-KIC-00219 (Medium-Period Synthetic)',
    mission: 'Kepler · Quarter 09 (Demo)',
    cadence: '1765s (Long Cadence)',
    periodDays: 7.45,
    depth: 0.0031,
  },
  {
    id: 'DEMO-TIC-00388',
    label: 'DEMO-TIC-00388 (Deep-Transit Synthetic)',
    mission: 'TESS · Sector 22 (Demo)',
    cadence: '120s (2-min)',
    periodDays: 2.71,
    depth: 0.0064,
  },
];

export function LightCurveAnalysisPage() {
  const [selectedPresetId, setSelectedPresetId] = useState(DEMO_PRESETS[0].id);
  const [showFlattened, setShowFlattened] = useState(true);
  const [showPdcsap, setShowPdcsap] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [sigmaClip, setSigmaClip] = useState(3.5);
  const [windowLength, setWindowLength] = useState(101);

  const activePreset = useMemo(
    () =>
      DEMO_PRESETS.find((p) => p.id === selectedPresetId) ?? DEMO_PRESETS[0],
    [selectedPresetId]
  );

  const curveData = useMemo(
    () =>
      generateDemoLightCurve(activePreset.periodDays, activePreset.depth, 160),
    [activePreset]
  );

  const activeSeries: LineSeriesConfig[] = useMemo(() => {
    const list: LineSeriesConfig[] = [];
    if (showRaw) {
      list.push({
        dataKey: 'rawFlux',
        name: 'Raw SAP Flux (Demo)',
        color: '#64748b',
        strokeWidth: 1.3,
        strokeDasharray: '4 3',
      });
    }
    if (showPdcsap) {
      list.push({
        dataKey: 'pdcsapFlux',
        name: 'PDCSAP Flux (Demo)',
        color: '#8b5cf6',
        strokeWidth: 1.6,
      });
    }
    if (showFlattened || list.length === 0) {
      list.push({
        dataKey: 'flattenedFlux',
        name: 'Flattened Normalized Flux (Demo)',
        color: '#38bdf8',
        strokeWidth: 1.9,
      });
    }
    return list;
  }, [showFlattened, showPdcsap, showRaw]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Photometry Workbench"
        title="Light Curve Analysis"
        description="Inspect time-series stellar brightness, compare SAP vs. PDCSAP vs. detrended flux streams, and tune Savitzky-Golay flattening controls."
      />

      <DemoDataBanner context="The waveforms below are synthetic mathematical demonstration curves generated locally to validate brush zoom, multi-series flux comparison, and photometry controls. Live Lightkurve downloads will be wired in upcoming phases." />

      {/* Target & Series Control Bar */}
      <section className="grid gap-4 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 lg:grid-cols-12">
        <div className="space-y-1.5 lg:col-span-5">
          <label
            htmlFor="demo-target-select"
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Demonstration Target Preset
          </label>
          <select
            id="demo-target-select"
            value={selectedPresetId}
            onChange={(e) => setSelectedPresetId(e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-[#050914] px-3.5 py-2.5 text-sm text-slate-100 focus:border-blue-500/60 focus:outline-none"
          >
            {DEMO_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 lg:col-span-7">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Flux Streams (Toggle Overlay)
          </span>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setShowFlattened((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                showFlattened
                  ? 'border-sky-500/45 bg-sky-500/15 text-sky-200'
                  : 'border-slate-800 bg-[#050914] text-slate-400 hover:text-slate-200'
              }`}
            >
              Flattened Flux
            </button>
            <button
              type="button"
              onClick={() => setShowPdcsap((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                showPdcsap
                  ? 'border-violet-500/45 bg-violet-500/15 text-violet-200'
                  : 'border-slate-800 bg-[#050914] text-slate-400 hover:text-slate-200'
              }`}
            >
              PDCSAP Flux
            </button>
            <button
              type="button"
              onClick={() => setShowRaw((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                showRaw
                  ? 'border-slate-500/60 bg-slate-700/35 text-slate-100'
                  : 'border-slate-800 bg-[#050914] text-slate-400 hover:text-slate-200'
              }`}
            >
              Raw SAP Flux
            </button>
            <Badge variant="violet" className="ml-auto">
              {activePreset.mission}
            </Badge>
          </div>
        </div>
      </section>

      {/* Telemetry Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Sampling Cadence"
          value={activePreset.cadence.split(' ')[0]}
          subtitle={activePreset.cadence}
          icon={Clock}
          accent="blue"
        />
        <StatCard
          label="Baseline Window"
          value="24.0"
          unit="days"
          subtitle="BJD 2458683.0 → 2458707.0 (Demo)"
          icon={Waves}
          accent="cyan"
        />
        <StatCard
          label="Data Points"
          value={curveData.length}
          unit="pts"
          subtitle="Synthetic binned cadence points"
          icon={Activity}
          accent="violet"
        />
        <StatCard
          label="Out-of-Transit RMS"
          value="450"
          unit="ppm"
          subtitle="Synthetic Gaussian noise floor"
          icon={Layers}
          accent="emerald"
        />
      </section>

      {/* Main Interactive Light Curve Chart */}
      <ChartCard
        title={`Photometric Time Series — ${activePreset.id}`}
        subtitle="Drag the brush handles below the chart to zoom into individual transit events."
        demoLabel="Synthetic Light Curve"
        minHeight={360}
        footer="Normalized relative flux centered at 1.0000. Once connected to Lightkurve, this view will render real SAP/PDCSAP FITS arrays."
      >
        <InteractiveLineChart
          data={curveData}
          xKey="timeBjd"
          xLabel="Time (BJD - Synthetic)"
          yLabel="Normalized Flux"
          yDomain={[0.99, 1.006]}
          height={360}
          enableBrush
          referenceY={{ y: 1.0, label: 'Normalized Baseline (1.0)' }}
          series={activeSeries}
        />
      </ChartCard>

      {/* Detrending Pipeline Parameters Panel */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
          <div className="flex items-center gap-2 border-b border-slate-800/70 pb-3">
            <Sliders className="h-4 w-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-white">
              Detrending & Outlier Controls (UI Preview)
            </h2>
          </div>

          <div className="mt-4 space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="savgol-window" className="text-slate-300">
                  Savitzky-Golay Window Length (cadences)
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
                step={10}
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
                min={2.0}
                max={6.0}
                step={0.5}
                value={sigmaClip}
                onChange={(e) => setSigmaClip(Number(e.target.value))}
                className="mt-2 w-full accent-violet-500"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
          <h2 className="border-b border-slate-800/70 pb-3 text-sm font-semibold text-white">
            Planned Lightkurve Preprocessing Steps
          </h2>
          <ol className="mt-4 space-y-3 text-xs text-slate-300">
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/15 font-mono text-[10px] text-blue-300">
                1
              </span>
              <span>
                Retrieve FITS light curve via{' '}
                <code className="font-mono text-blue-300">
                  lightkurve.search_lightcurve
                </code>{' '}
                and filter non-zero quality bitmasks.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/15 font-mono text-[10px] text-blue-300">
                2
              </span>
              <span>
                Normalize flux to median unity and remove cosmic-ray flares
                above <span className="font-mono text-violet-300">{sigmaClip.toFixed(1)}σ</span>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/15 font-mono text-[10px] text-blue-300">
                3
              </span>
              <span>
                Apply Savitzky-Golay flattening (window{' '}
                <span className="font-mono text-blue-300">{windowLength}</span>) to
                isolate planetary transits from stellar rotational modulation.
              </span>
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
}
