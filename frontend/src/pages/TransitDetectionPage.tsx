import { Gauge, Orbit, RadioTower, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { InteractiveLineChart } from '../components/charts/InteractiveLineChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DemoDataBanner } from '../components/ui/DemoDataBanner';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import {
  DEMO_TRANSIT_CANDIDATES,
  generateDemoPeriodogram,
  generateDemoPhaseFoldedCurve,
} from '../data/demoData';
import type { TransitCandidate } from '../types/astronomy';

const VETTING_BADGE: Record<
  TransitCandidate['vettingStatus'],
  'emerald' | 'amber' | 'rose'
> = {
  Pass: 'emerald',
  Review: 'amber',
  Flagged: 'rose',
};

export function TransitDetectionPage() {
  const [selectedCandidate, setSelectedCandidate] = useState<TransitCandidate>(
    DEMO_TRANSIT_CANDIDATES[0]
  );
  const [minPeriod, setMinPeriod] = useState(1.0);
  const [maxPeriod, setMaxPeriod] = useState(15.0);
  const [sdeThreshold, setSdeThreshold] = useState(7.0);

  const periodogramData = useMemo(
    () =>
      generateDemoPeriodogram(
        Math.min(selectedCandidate.periodDays, maxPeriod - 1),
        minPeriod,
        maxPeriod
      ),
    [selectedCandidate.periodDays, minPeriod, maxPeriod]
  );

  const phaseFoldedData = useMemo(
    () => generateDemoPhaseFoldedCurve(selectedCandidate.depthPpm / 1_000_000 * 3.2),
    [selectedCandidate.depthPpm]
  );

  const peakPoint = useMemo(() => {
    return periodogramData.reduce(
      (best, cur) => (cur.sde > best.sde ? cur : best),
      periodogramData[0]
    );
  }, [periodogramData]);

  const columns: Array<DataTableColumn<TransitCandidate>> = useMemo(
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
        key: 'periodDays',
        header: 'Period (d)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.periodDays,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.periodDays.toFixed(3)}
          </span>
        ),
      },
      {
        key: 'epochBjd',
        header: 'Epoch (BJD)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.epochBjd,
        render: (r) => (
          <span className="font-mono tabular-nums">{r.epochBjd.toFixed(2)}</span>
        ),
      },
      {
        key: 'durationHrs',
        header: 'Duration (hr)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.durationHrs,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.durationHrs.toFixed(2)}
          </span>
        ),
      },
      {
        key: 'depthPpm',
        header: 'Depth (ppm)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.depthPpm,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.depthPpm.toLocaleString()}
          </span>
        ),
      },
      {
        key: 'oddEvenSigma',
        header: 'Odd-Even (σ)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.oddEvenSigma,
        render: (r) => (
          <span
            className={`font-mono tabular-nums ${
              r.oddEvenSigma > 3 ? 'text-rose-400' : 'text-slate-200'
            }`}
          >
            {r.oddEvenSigma.toFixed(2)}σ
          </span>
        ),
      },
      {
        key: 'vettingStatus',
        header: 'Vetting',
        sortable: true,
        sortValue: (r) => r.vettingStatus,
        render: (r) => (
          <Badge variant={VETTING_BADGE[r.vettingStatus]}>
            {r.vettingStatus}
          </Badge>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Signal Discovery"
        title="Transit Detection"
        description="Evaluate Box Least Squares (BLS) periodograms, inspect Signal Detection Efficiency (SDE) peaks, and verify phase-folded transit shapes."
      />

      <DemoDataBanner context="BLS periodograms, phase-folded curves, and transit parameters below are synthetic demonstration signals illustrating the expected astropy.timeseries.BoxLeastSquares workflow." />

      {/* BLS Search Parameters */}
      <section className="grid gap-4 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 md:grid-cols-3">
        <div>
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="min-period" className="text-slate-300">
              Min Search Period
            </label>
            <span className="font-mono text-blue-300 tabular-nums">
              {minPeriod.toFixed(1)} d
            </span>
          </div>
          <input
            id="min-period"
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
            <label htmlFor="max-period" className="text-slate-300">
              Max Search Period
            </label>
            <span className="font-mono text-blue-300 tabular-nums">
              {maxPeriod.toFixed(1)} d
            </span>
          </div>
          <input
            id="max-period"
            type="range"
            min={8.0}
            max={30.0}
            step={1.0}
            value={maxPeriod}
            onChange={(e) => setMaxPeriod(Number(e.target.value))}
            className="mt-2 w-full accent-blue-500"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="sde-threshold" className="text-slate-300">
              SDE Detection Threshold
            </label>
            <span className="font-mono text-violet-300 tabular-nums">
              {sdeThreshold.toFixed(1)}
            </span>
          </div>
          <input
            id="sde-threshold"
            type="range"
            min={4.0}
            max={12.0}
            step={0.5}
            value={sdeThreshold}
            onChange={(e) => setSdeThreshold(Number(e.target.value))}
            className="mt-2 w-full accent-violet-500"
          />
        </div>
      </section>

      {/* Key Detection Stats */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Peak Period"
          value={peakPoint.periodDays.toFixed(2)}
          unit="days"
          subtitle={`Selected: ${selectedCandidate.targetId}`}
          icon={Orbit}
          accent="blue"
        />
        <StatCard
          label="Peak SDE Power"
          value={peakPoint.sde.toFixed(2)}
          subtitle={
            peakPoint.sde >= sdeThreshold
              ? `Exceeds ${sdeThreshold.toFixed(1)} threshold`
              : `Below ${sdeThreshold.toFixed(1)} threshold`
          }
          icon={RadioTower}
          accent="violet"
        />
        <StatCard
          label="Transit SNR"
          value={selectedCandidate.snr.toFixed(1)}
          subtitle={`Depth: ${selectedCandidate.depthPpm} ppm (Demo)`}
          icon={Gauge}
          accent="cyan"
        />
        <StatCard
          label="Odd-Even Consistency"
          value={`${selectedCandidate.oddEvenSigma.toFixed(2)}σ`}
          subtitle={
            selectedCandidate.oddEvenSigma > 3
              ? 'High discrepancy — eclipsing binary flag'
              : 'Consistent alternating transit depths'
          }
          icon={ShieldAlert}
          accent={selectedCandidate.oddEvenSigma > 3 ? 'violet' : 'emerald'}
        />
      </section>

      {/* Periodogram & Phase-Folded Charts */}
      <section className="grid gap-6 xl:grid-cols-2">
        <ChartCard
          title="Box Least Squares (BLS) Periodogram"
          subtitle="Signal Detection Efficiency (SDE) across trial orbital periods."
          demoLabel="Synthetic BLS Curve"
          footer="Dashed horizontal reference indicates the active SDE threshold; vertical marker marks peak trial period."
        >
          <InteractiveLineChart
            data={periodogramData}
            xKey="periodDays"
            xLabel="Trial Period (days)"
            yLabel="BLS SDE"
            height={300}
            referenceY={{
              y: sdeThreshold,
              label: `Threshold ${sdeThreshold.toFixed(1)}`,
              color: '#f59e0b',
            }}
            referenceX={{
              x: peakPoint.periodDays,
              label: `Peak ${peakPoint.periodDays}d`,
              color: '#a78bfa',
            }}
            series={[
              {
                dataKey: 'sde',
                name: 'BLS SDE (Demo)',
                color: '#60a5fa',
                strokeWidth: 1.8,
              },
            ]}
          />
        </ChartCard>

        <ChartCard
          title="Phase-Folded Transit Profile"
          subtitle={`Synthetic flux folded at P = ${selectedCandidate.periodDays.toFixed(3)} d around mid-transit phase 0.0.`}
          demoLabel="Synthetic Folded Signal"
          footer="Blue curve shows synthetic phase-binned flux; violet overlay shows idealized box-transit model fit."
        >
          <InteractiveLineChart
            data={phaseFoldedData}
            xKey="phase"
            xLabel="Orbital Phase (cycles)"
            yLabel="Relative Flux"
            height={300}
            referenceX={{ x: 0, label: 'T₀ (Phase 0)', color: '#38bdf8' }}
            series={[
              {
                dataKey: 'flux',
                name: 'Folded Flux (Demo)',
                color: '#38bdf8',
                strokeWidth: 1.4,
              },
              {
                dataKey: 'modelFlux',
                name: 'Transit Box Model (Demo)',
                color: '#a78bfa',
                strokeWidth: 2.2,
              },
            ]}
          />
        </ChartCard>
      </section>

      {/* Detected Candidates Table */}
      <DataTable
        title="Threshold Crossing Events (Demonstration Queue)"
        subtitle="Select any row to update the BLS periodogram and phase-folded preview charts."
        data={DEMO_TRANSIT_CANDIDATES}
        columns={columns}
        rowKey={(row) => row.id}
        selectedRowKey={selectedCandidate.id}
        onRowClick={(row) => setSelectedCandidate(row)}
        searchPlaceholder="Filter transit candidates..."
      />
    </div>
  );
}
