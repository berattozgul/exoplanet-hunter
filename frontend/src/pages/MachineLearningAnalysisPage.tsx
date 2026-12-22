import {
  Award,
  BrainCircuit,
  CheckCircle2,
  Crosshair,
  Layers,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { InteractiveBarChart } from '../components/charts/InteractiveBarChart';
import { InteractiveLineChart } from '../components/charts/InteractiveLineChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DemoBadge, DemoDataBanner } from '../components/ui/DemoDataBanner';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { DEMO_EXOPLANET_RECORDS, DEMO_ML_MODELS } from '../data/demoData';
import type { ExoplanetRecord, ModelMetricSummary } from '../types/astronomy';

export function MachineLearningAnalysisPage() {
  const [activeModelId, setActiveModelId] =
    useState<ModelMetricSummary['modelId']>('xgboost');

  const activeModel = useMemo(
    () =>
      DEMO_ML_MODELS.find((m) => m.modelId === activeModelId) ??
      DEMO_ML_MODELS[0],
    [activeModelId]
  );

  const predictionColumns: Array<DataTableColumn<ExoplanetRecord>> = useMemo(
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
        key: 'predictedClass',
        header: 'Demo Prediction',
        sortable: true,
        sortValue: (r) => (r.confidenceScore >= 0.5 ? 'Planet' : 'FP'),
        render: (r) => (
          <Badge variant={r.confidenceScore >= 0.5 ? 'emerald' : 'rose'}>
            {r.confidenceScore >= 0.5 ? 'Planet Candidate' : 'False Positive'}
          </Badge>
        ),
      },
      {
        key: 'confidenceScore',
        header: 'Planet Probability (Demo)',
        sortable: true,
        sortValue: (r) => r.confidenceScore,
        render: (r) => (
          <div className="flex min-w-[150px] items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full ${
                  r.confidenceScore >= 0.5
                    ? 'bg-gradient-to-r from-blue-500 to-emerald-400'
                    : 'bg-gradient-to-r from-rose-500 to-amber-400'
                }`}
                style={{ width: `${Math.round(r.confidenceScore * 100)}%` }}
              />
            </div>
            <span className="w-10 text-right font-mono text-xs tabular-nums">
              {(r.confidenceScore * 100).toFixed(0)}%
            </span>
          </div>
        ),
      },
      {
        key: 'snr',
        header: 'Input SNR',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.snr,
        render: (r) => (
          <span className="font-mono tabular-nums">{r.snr.toFixed(1)}</span>
        ),
      },
    ],
    []
  );

  const cm = activeModel.confusionMatrix;
  const cmTotal = cm.tp + cm.fp + cm.fn + cm.tn;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Automated Vetting Models"
        title="Machine Learning Analysis"
        description="Evaluate candidate classification architectures, compare ROC diagnostics, and audit photometric feature attributions."
      />

      <DemoDataBanner context="Model evaluation metrics (ROC-AUC, precision, recall, confusion matrices, and feature importances) are placeholder benchmarks for UI layout review. Real metrics will be logged after training Scikit-learn and XGBoost models on NASA KOI/TOI datasets." />

      {/* Model Selector Tabs */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BrainCircuit className="h-4 w-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-white">
              {activeModel.modelName}
            </h2>
          </div>
          <p className="text-xs text-slate-400">{activeModel.description}</p>
        </div>

        <div className="inline-flex shrink-0 flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#050914] p-1">
          {DEMO_ML_MODELS.map((model) => (
            <button
              key={model.modelId}
              type="button"
              onClick={() => setActiveModelId(model.modelId)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeModelId === model.modelId
                  ? 'bg-gradient-to-r from-blue-500/25 to-violet-500/25 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {model.modelId === 'xgboost'
                ? 'XGBoost'
                : model.modelId === 'random_forest'
                  ? 'Random Forest'
                  : 'Ensemble'}
            </button>
          ))}
        </div>
      </section>

      {/* Metrics Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="ROC-AUC"
          value={activeModel.rocAuc.toFixed(3)}
          subtitle={`PR-AUC: ${activeModel.prAuc.toFixed(3)} (Demo)`}
          icon={Award}
          accent="blue"
        />
        <StatCard
          label="Precision"
          value={`${(activeModel.precision * 100).toFixed(1)}%`}
          subtitle="Candidate purity on validation split"
          icon={Crosshair}
          accent="violet"
        />
        <StatCard
          label="Recall"
          value={`${(activeModel.recall * 100).toFixed(1)}%`}
          subtitle="True transit recovery sensitivity"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          label="F1-Score"
          value={activeModel.f1Score.toFixed(3)}
          subtitle={`Demo split: ${activeModel.trainingSamples.toLocaleString()} TCEs`}
          icon={Layers}
          accent="cyan"
        />
      </section>

      {/* Feature Importance + ROC Curve */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ChartCard
            title="Feature Importance Ranking"
            subtitle="Illustrative normalized attribution weights across transit morphology and vetting signals."
            demoLabel="Demo Feature Weights"
            footer="Planned backend integration will compute gain/SHAP values directly from trained XGBoost & Scikit-learn pipelines."
          >
            <InteractiveBarChart
              data={activeModel.featureImportance}
              categoryKey="feature"
              valueKey="importance"
              valueName="Importance"
              layout="vertical"
              height={300}
              valueFormatter={(v) => `${(v * 100).toFixed(1)}%`}
            />
          </ChartCard>
        </div>

        <div className="xl:col-span-5">
          <ChartCard
            title="ROC Diagnostic Curve"
            subtitle="True Positive Rate vs. False Positive Rate against random baseline."
            demoLabel="Demo ROC Curve"
            footer={`Illustrative ROC-AUC = ${activeModel.rocAuc.toFixed(3)}.`}
          >
            <InteractiveLineChart
              data={activeModel.rocCurve}
              xKey="fpr"
              xLabel="False Positive Rate"
              yLabel="True Positive Rate"
              yDomain={[0, 1]}
              height={300}
              series={[
                {
                  dataKey: 'tpr',
                  name: 'Classifier ROC (Demo)',
                  color: '#38bdf8',
                  strokeWidth: 2.2,
                },
                {
                  dataKey: 'baseline',
                  name: 'Random Baseline',
                  color: '#475569',
                  strokeWidth: 1.4,
                  strokeDasharray: '4 4',
                },
              ]}
            />
          </ChartCard>
        </div>
      </section>

      {/* Confusion Matrix */}
      <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Validation Confusion Matrix (Placeholder)
            </h2>
            <p className="text-xs text-slate-400">
              Binary classification matrix separating planetary candidates from
              astrophysical/instrumental false positives.
            </p>
          </div>
          <DemoBadge />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4">
            <p className="text-[11px] uppercase tracking-wider text-emerald-300">
              True Positives (TP)
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
              {cm.tp}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-400">
              {((cm.tp / cmTotal) * 100).toFixed(1)}% of validation set
            </p>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-rose-500/8 p-4">
            <p className="text-[11px] uppercase tracking-wider text-rose-300">
              False Positives (FP)
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
              {cm.fp}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-400">
              {((cm.fp / cmTotal) * 100).toFixed(1)}% of validation set
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-4">
            <p className="text-[11px] uppercase tracking-wider text-amber-300">
              False Negatives (FN)
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
              {cm.fn}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-400">
              {((cm.fn / cmTotal) * 100).toFixed(1)}% of validation set
            </p>
          </div>

          <div className="rounded-xl border border-blue-500/30 bg-blue-500/8 p-4">
            <p className="text-[11px] uppercase tracking-wider text-blue-300">
              True Negatives (TN)
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
              {cm.tn}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-400">
              {((cm.tn / cmTotal) * 100).toFixed(1)}% of validation set
            </p>
          </div>
        </div>
      </section>

      {/* Prediction Scores Table */}
      <DataTable
        title="Candidate Classification Scores (Demonstration)"
        subtitle="Sample output table format for batch vetting predictions."
        data={DEMO_EXOPLANET_RECORDS}
        columns={predictionColumns}
        rowKey={(row) => row.id}
        searchPlaceholder="Filter targets by ID or mission..."
      />
    </div>
  );
}
