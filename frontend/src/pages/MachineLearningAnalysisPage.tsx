import {
  AlertTriangle,
  Award,
  BrainCircuit,
  CheckCircle2,
  Crosshair,
  Database,
  Layers,
  Play,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { PlotlyData, PlotlyLayout } from 'plotly.js-dist-min';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { PlotlyChart } from '../components/charts/PlotlyChart';
import { Badge } from '../components/ui/Badge';
import { ChartCard } from '../components/ui/ChartCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { PageHeader } from '../components/ui/PageHeader';
import { SearchInput } from '../components/ui/SearchInput';
import { StatCard } from '../components/ui/StatCard';
import { useToast } from '../components/ui/ToastProvider';
import {
  extractApiErrorMessage,
  fetchMlMetrics,
  predictMlFromFeatures,
  predictMlFromTarget,
  saveAnalysisRecord,
} from '../services/api';
import type {
  CandidateScoreSample,
  MlMetricsResponse,
  MlPredictResponse,
  TargetMlPredictionResponse,
  TrainedModelMetrics,
} from '../types/api';

type ModelId = 'xgboost' | 'random_forest' | 'logistic_regression';

const MODEL_COLORS: Record<string, string> = {
  xgboost: '#38bdf8',
  random_forest: '#a78bfa',
  logistic_regression: '#fbbf24',
};

const TARGET_PRESETS = [
  { label: 'HAT-P-7', target: 'KIC 10666592', catalog: 'HAT-P-7', mission: 'Kepler' },
  { label: 'Kepler-6', target: 'KIC 10874614', catalog: 'Kepler-6', mission: 'Kepler' },
  { label: 'Kepler-8', target: 'KIC 6922244', catalog: 'Kepler-8', mission: 'Kepler' },
  { label: 'Kepler-10', target: 'KIC 11904151', catalog: 'Kepler-10', mission: 'Kepler' },
];

export function MachineLearningAnalysisPage() {
  const { notify } = useToast();
  const [metrics, setMetrics] = useState<MlMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeModelId, setActiveModelId] = useState<ModelId>('xgboost');

  // Prediction Workbench state
  const [predictTab, setPredictTab] = useState<'observation' | 'manual'>(
    'observation'
  );
  const [obsTargetInput, setObsTargetInput] = useState('KIC 10666592');
  const [obsCatalog, setObsCatalog] = useState<string | undefined>('HAT-P-7');
  const [obsMission, setObsMission] = useState<string | undefined>('Kepler');
  const [obsPredLoading, setObsPredLoading] = useState(false);
  const [obsPredError, setObsPredError] = useState<string | null>(null);
  const [obsPrediction, setObsPrediction] =
    useState<TargetMlPredictionResponse | null>(null);

  // Manual feature simulator state
  const [mPeriod, setMPeriod] = useState('3.52');
  const [mDuration, setMDuration] = useState('3.10');
  const [mDepth, setMDepth] = useState('1450');
  const [mSnr, setMSnr] = useState('28.0');
  const [mImpact, setMImpact] = useState('0.25');
  const [mSteff, setMSteff] = useState('5750');
  const [mSrad, setMSrad] = useState('1.05');
  const [manualLoading, setManualLoading] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualPrediction, setManualPrediction] =
    useState<MlPredictResponse | null>(null);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMlMetrics();
      setMetrics(data);
      if (
        data.best_model_id === 'xgboost' ||
        data.best_model_id === 'random_forest' ||
        data.best_model_id === 'logistic_regression'
      ) {
        setActiveModelId(data.best_model_id);
      }
    } catch (err) {
      setError(
        extractApiErrorMessage(
          err,
          'Unable to load trained ML metrics. Ensure models are trained and FastAPI is running.'
        )
      );
      setMetrics(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const activeModel = useMemo<TrainedModelMetrics | null>(() => {
    if (!metrics || metrics.models.length === 0) return null;
    return (
      metrics.models.find((m) => m.model_id === activeModelId) ??
      metrics.models[0]
    );
  }, [metrics, activeModelId]);

  const handleRunObservationPrediction = async (
    target = obsTargetInput,
    mission = obsMission,
    catalog = obsCatalog
  ) => {
    if (!target.trim()) return;
    setObsPredLoading(true);
    setObsPredError(null);
    try {
      const res = await predictMlFromTarget(target.trim(), {
        model_id: activeModelId,
        mission,
        catalog_name: catalog,
      });
      setObsPrediction(res);
    } catch (err) {
      setObsPredError(
        extractApiErrorMessage(
          err,
          'Failed to score live observation with trained model.'
        )
      );
      setObsPrediction(null);
    } finally {
      setObsPredLoading(false);
    }
  };

  const handleRunManualPrediction = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualLoading(true);
    setManualError(null);
    try {
      const res = await predictMlFromFeatures({
        model_id: activeModelId,
        period_days: Number(mPeriod),
        duration_hrs: Number(mDuration),
        depth_ppm: Number(mDepth),
        snr: Number(mSnr),
        impact: mImpact ? Number(mImpact) : null,
        stellar_teff_k: mSteff ? Number(mSteff) : null,
        stellar_radius_rsun: mSrad ? Number(mSrad) : null,
      });
      setManualPrediction(res);
      notify({
        tone: 'success',
        title: 'ML Prediction Complete',
        message: `${res.model_name}: ${(res.planet_candidate_probability * 100).toFixed(1)}% planet-like triage score.`,
      });
    } catch (err) {
      const msg = extractApiErrorMessage(
        err,
        'Failed to evaluate supplied features.'
      );
      setManualError(msg);
      notify({ tone: 'error', title: 'Prediction Failed', message: msg });
      setManualPrediction(null);
    } finally {
      setManualLoading(false);
    }
  };

  const handleSaveMlPrediction = async (
    targetId: string,
    pred: MlPredictResponse,
    rawFits?: string | null
  ) => {
    try {
      const saved = await saveAnalysisRecord({
        analysis_type: 'ml_prediction',
        target_id: targetId,
        mission: rawFits ? 'Kepler' : 'Custom Simulation',
        title: `ML Prediction (${pred.model_name}) — ${targetId}`,
        processing_parameters: { model_id: pred.model_id },
        metrics: {
          planet_candidate_probability: pred.planet_candidate_probability,
          false_positive_probability: pred.false_positive_probability,
          predicted_label: pred.predicted_label,
          priority_tier: pred.priority_tier,
        },
        results: {
          used_features: pred.used_features,
          imputed_features: pred.imputed_features,
          scientific_disclaimer: pred.scientific_disclaimer,
        },
        raw_fits_filename: rawFits ?? null,
      });
      notify({
        tone: 'success',
        title: 'ML Prediction Saved',
        message: `Stored record ${saved.analysis_id} in Analysis History.`,
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Failed to Save Prediction',
        message: extractApiErrorMessage(err),
      });
    }
  };

  // Multi-model ROC Plotly traces
  const rocTraces = useMemo<PlotlyData[]>(() => {
    if (!metrics) return [];
    const list: PlotlyData[] = metrics.models.map((m) => ({
      type: 'scatter',
      mode: 'lines',
      name: `${m.model_name} (AUC ${m.roc_auc.toFixed(3)})`,
      x: m.roc_curve.map((p) => p.fpr),
      y: m.roc_curve.map((p) => p.tpr),
      line: {
        color: MODEL_COLORS[m.model_id] || '#38bdf8',
        width: m.model_id === activeModelId ? 2.6 : 1.6,
      },
    }));
    list.push({
      type: 'scatter',
      mode: 'lines',
      name: 'Random Baseline (0.500)',
      x: [0, 1],
      y: [0, 1],
      line: { color: '#475569', width: 1.2, dash: 'dash' },
    });
    return list;
  }, [metrics, activeModelId]);

  const rocLayout = useMemo<PlotlyLayout>(
    () => ({
      xaxis: {
        title: { text: 'False Positive Rate', standoff: 8 },
        range: [0, 1],
        gridcolor: 'rgba(148,163,184,0.1)',
      },
      yaxis: {
        title: { text: 'True Positive Rate', standoff: 8 },
        range: [0, 1.02],
        gridcolor: 'rgba(148,163,184,0.1)',
      },
    }),
    []
  );

  // Multi-model Precision-Recall Plotly traces
  const prTraces = useMemo<PlotlyData[]>(() => {
    if (!metrics) return [];
    return metrics.models.map((m) => ({
      type: 'scatter',
      mode: 'lines',
      name: `${m.model_name} (PR-AUC ${m.pr_auc.toFixed(3)})`,
      x: m.pr_curve.map((p) => p.recall),
      y: m.pr_curve.map((p) => p.precision),
      line: {
        color: MODEL_COLORS[m.model_id] || '#a78bfa',
        width: m.model_id === activeModelId ? 2.6 : 1.6,
      },
    }));
  }, [metrics, activeModelId]);

  const prLayout = useMemo<PlotlyLayout>(
    () => ({
      xaxis: {
        title: { text: 'Recall (Sensitivity)', standoff: 8 },
        range: [0, 1],
        gridcolor: 'rgba(148,163,184,0.1)',
      },
      yaxis: {
        title: { text: 'Precision (Purity)', standoff: 8 },
        range: [0, 1.02],
        gridcolor: 'rgba(148,163,184,0.1)',
      },
    }),
    []
  );

  // Feature Importance horizontal bar chart
  const featureTraces = useMemo<PlotlyData[]>(() => {
    if (!activeModel) return [];
    const top10 = [...activeModel.feature_importance].slice(0, 10).reverse();
    return [
      {
        type: 'bar',
        orientation: 'h',
        x: top10.map((f) => Number((f.importance * 100).toFixed(2))),
        y: top10.map((f) => f.feature),
        marker: {
          color: top10.map((f) =>
            f.category === 'Signal Strength'
              ? '#38bdf8'
              : f.category === 'Transit Geometry'
                ? '#8b5cf6'
                : f.category === 'Planetary Estimate'
                  ? '#34d399'
                  : '#60a5fa'
          ),
          opacity: 0.9,
        },
        hovertemplate: '%{y}: %{x:.2f}%<extra>Importance</extra>',
      },
    ];
  }, [activeModel]);

  const featureLayout = useMemo<PlotlyLayout>(
    () => ({
      margin: { t: 12, r: 22, b: 40, l: 175 },
      showlegend: false,
      xaxis: {
        title: { text: 'Normalized Feature Importance (%)', standoff: 8 },
        gridcolor: 'rgba(148,163,184,0.1)',
      },
      yaxis: {
        gridcolor: 'rgba(148,163,184,0.06)',
      },
    }),
    []
  );

  const candidateColumns: Array<DataTableColumn<CandidateScoreSample>> = useMemo(
    () => [
      {
        key: 'kepoi_name',
        header: 'KOI Name',
        sortable: true,
        sortValue: (r) => r.kepoi_name,
        render: (r) => (
          <div>
            <span className="font-mono font-medium text-blue-300">
              {r.kepoi_name}
            </span>
            <p className="font-mono text-[10px] text-slate-500">
              KIC {r.kepid}
            </p>
          </div>
        ),
      },
      {
        key: 'period_days',
        header: 'Period (d)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.period_days,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.period_days.toFixed(3)}
          </span>
        ),
      },
      {
        key: 'depth_ppm',
        header: 'Depth (ppm)',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.depth_ppm,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {Math.round(r.depth_ppm).toLocaleString()}
          </span>
        ),
      },
      {
        key: 'snr',
        header: 'SNR',
        align: 'right',
        sortable: true,
        sortValue: (r) => r.snr ?? -1,
        render: (r) => (
          <span className="font-mono tabular-nums">
            {r.snr !== null ? r.snr.toFixed(1) : '—'}
          </span>
        ),
      },
      {
        key: 'planet_probability',
        header: 'Triage Score',
        sortable: true,
        sortValue: (r) => r.planet_probability,
        render: (r) => (
          <div className="flex min-w-[140px] items-center gap-2.5">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400"
                style={{ width: `${Math.round(r.planet_probability * 100)}%` }}
              />
            </div>
            <span className="w-11 text-right font-mono text-xs tabular-nums">
              {(r.planet_probability * 100).toFixed(1)}%
            </span>
          </div>
        ),
      },
      {
        key: 'priority_band',
        header: 'Triage Band (Unconfirmed)',
        render: (r) => <Badge variant="blue">{r.priority_band}</Badge>,
      },
    ],
    []
  );

  const cm = activeModel?.confusion_matrix;
  const cmTotal = cm ? cm.tp + cm.fp + cm.fn + cm.tn : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Phase 6 · Real NASA Kepler KOI Trained Classifiers"
        title="Machine Learning Analysis"
        description="Star-grouped, leakage-free Logistic Regression, Random Forest, and XGBoost classifiers trained on NASA Kepler Objects of Interest (CONFIRMED vs. FALSE POSITIVE) for exoplanet candidate triage."
        showDemoBadge={false}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {metrics ? (
              <Badge variant="emerald">
                <ShieldCheck className="h-3 w-3" />
                0 Overlapping Host Stars
              </Badge>
            ) : null}
            <button
              type="button"
              onClick={() => void loadMetrics()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh Metrics
            </button>
          </div>
        }
      />

      {/* Explicit Scientific Integrity Disclaimer */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-100"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-amber-200">
            Scientific Classification Notice:
          </strong>{' '}
          Model predictions are statistical vetting &amp; triage probabilities
          derived from physical transit observables. A high score{' '}
          <strong>never confirms a new exoplanet</strong>; independent
          spectroscopic, imaging, or transit-timing follow-up is required.
        </p>
      </div>

      {loading ? (
        <LoadingState
          message="Loading trained NASA KOI model evaluation metrics..."
          subMessage="GET /api/ml/metrics"
        />
      ) : error ? (
        <ErrorState
          title="ML Metrics Unavailable"
          message={error}
          onRetry={() => void loadMetrics()}
        />
      ) : metrics && activeModel ? (
        <>
          {/* Dataset & Leakage-Control Provenance */}
          <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-3">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-blue-400" />
                <h2 className="text-sm font-semibold text-white">
                  {metrics.dataset.source}
                </h2>
              </div>
              <Badge variant="violet">
                {metrics.dataset.feature_count} Physical Features · No Vetting
                Flags
              </Badge>
            </div>

            <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Confirmed (y=1)</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-emerald-300 tabular-nums">
                  {metrics.dataset.confirmed_count.toLocaleString()}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">False Positives (y=0)</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-rose-300 tabular-nums">
                  {metrics.dataset.false_positive_count.toLocaleString()}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Candidates (Held Out)</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-blue-300 tabular-nums">
                  {metrics.dataset.candidate_count.toLocaleString()}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Star-Grouped Split</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-100 tabular-nums">
                  {metrics.dataset.train_samples.toLocaleString()} /{' '}
                  {metrics.dataset.test_samples.toLocaleString()}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800/70 bg-[#050914] p-3">
                <dt className="text-slate-400">Host Star Overlap</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-emerald-400 tabular-nums">
                  {metrics.dataset.overlapping_host_stars} (Verified)
                </dd>
              </div>
            </dl>

            <p className="mt-3 text-[11px] text-slate-400">
              <strong>Imbalance &amp; Split:</strong>{' '}
              {metrics.dataset.split_strategy} ·{' '}
              {metrics.dataset.imbalance_strategy}. Excluded leaking NASA flags:{' '}
              <code className="font-mono text-slate-300">
                {metrics.dataset.excluded_leakage_columns.join(', ')}
              </code>
              .
            </p>
          </section>

          {/* Model Selector + Comparison Table */}
          <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <BrainCircuit className="h-4 w-4 text-violet-400" />
                  <h2 className="text-sm font-semibold text-white">
                    {activeModel.model_name}
                  </h2>
                  {activeModel.model_id === metrics.best_model_id ? (
                    <Badge variant="emerald">Best PR-AUC</Badge>
                  ) : null}
                </div>
                <p className="text-xs text-slate-400">
                  {activeModel.description}
                </p>
              </div>

              <div className="inline-flex shrink-0 flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#050914] p-1">
                {metrics.models.map((m) => (
                  <button
                    key={m.model_id}
                    type="button"
                    onClick={() => setActiveModelId(m.model_id as ModelId)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      activeModelId === m.model_id
                        ? 'bg-gradient-to-r from-blue-500/25 to-violet-500/25 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.model_id === 'xgboost'
                      ? 'XGBoost'
                      : m.model_id === 'random_forest'
                        ? 'Random Forest'
                        : 'Logistic Reg.'}
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Model Comparison Matrix */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-slate-800/80 bg-[#050914] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="px-3 py-2.5">Model</th>
                    <th className="px-3 py-2.5 text-right">ROC-AUC</th>
                    <th className="px-3 py-2.5 text-right">PR-AUC</th>
                    <th className="px-3 py-2.5 text-right">Precision</th>
                    <th className="px-3 py-2.5 text-right">Recall</th>
                    <th className="px-3 py-2.5 text-right">F1-Score</th>
                    <th className="px-3 py-2.5 text-right">Accuracy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {metrics.models.map((m) => (
                    <tr
                      key={m.model_id}
                      onClick={() => setActiveModelId(m.model_id as ModelId)}
                      className={`cursor-pointer transition ${
                        m.model_id === activeModelId
                          ? 'bg-blue-500/12 text-white'
                          : 'text-slate-300 hover:bg-slate-800/35'
                      }`}
                    >
                      <td className="px-3 py-2.5 font-sans font-medium">
                        {m.model_name}
                      </td>
                      <td className="px-3 py-2.5 text-right text-sky-300">
                        {m.roc_auc.toFixed(4)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-emerald-300">
                        {m.pr_auc.toFixed(4)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {(m.precision * 100).toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {(m.recall * 100).toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {m.f1_score.toFixed(4)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-400">
                        {(m.accuracy * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Selected Model KPI Cards (6 Metrics) */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="ROC-AUC"
              value={activeModel.roc_auc.toFixed(3)}
              subtitle="Threshold-free ranking"
              icon={Award}
              accent="blue"
              isDemo={false}
            />
            <StatCard
              label="PR-AUC"
              value={activeModel.pr_auc.toFixed(3)}
              subtitle={`CV: ${activeModel.cv_pr_auc.toFixed(3)}`}
              icon={Sparkles}
              accent="emerald"
              isDemo={false}
            />
            <StatCard
              label="Precision"
              value={`${(activeModel.precision * 100).toFixed(1)}%`}
              subtitle="Candidate purity"
              icon={Crosshair}
              accent="violet"
              isDemo={false}
            />
            <StatCard
              label="Recall"
              value={`${(activeModel.recall * 100).toFixed(1)}%`}
              subtitle="Planet recovery"
              icon={CheckCircle2}
              accent="cyan"
              isDemo={false}
            />
            <StatCard
              label="F1-Score"
              value={activeModel.f1_score.toFixed(3)}
              subtitle="Harmonic P/R balance"
              icon={Layers}
              accent="blue"
              isDemo={false}
            />
            <StatCard
              label="Accuracy"
              value={`${(activeModel.accuracy * 100).toFixed(1)}%`}
              subtitle="Not used alone (imbalanced)"
              icon={ShieldCheck}
              accent="violet"
              isDemo={false}
            />
          </section>

          {/* Interactive Plotly ROC & Precision-Recall Curves */}
          <section className="grid gap-6 xl:grid-cols-2">
            <ChartCard
              title="Multi-Model ROC Curve (Held-Out Test Set)"
              subtitle="Comparing XGBoost, Random Forest, and Logistic Regression on unseen host stars."
              isDemo={false}
              minHeight={310}
            >
              <PlotlyChart data={rocTraces} layout={rocLayout} height={310} />
            </ChartCard>

            <ChartCard
              title="Multi-Model Precision–Recall Curve"
              subtitle="Primary diagnostic for imbalanced exoplanet vetting (~36% confirmed vs. ~64% false positives)."
              isDemo={false}
              minHeight={310}
            >
              <PlotlyChart data={prTraces} layout={prLayout} height={310} />
            </ChartCard>
          </section>

          {/* Feature Importance + Confusion Matrix */}
          <section className="grid gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <ChartCard
                title={`Top Physical Feature Importances — ${activeModel.model_name}`}
                subtitle="Normalized feature attributions using strictly physical observables (zero NASA vetting flags)."
                isDemo={false}
                minHeight={320}
              >
                <PlotlyChart
                  data={featureTraces}
                  layout={featureLayout}
                  height={320}
                />
              </ChartCard>
            </div>

            {cm ? (
              <div className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 xl:col-span-5">
                <div>
                  <h2 className="border-b border-slate-800/70 pb-3 text-sm font-semibold text-white">
                    Test Set Confusion Matrix ({cmTotal.toLocaleString()} KOIs)
                  </h2>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4">
                      <p className="text-[11px] uppercase tracking-wider text-emerald-300">
                        True Positives (TP)
                      </p>
                      <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                        {cm.tp}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-slate-400">
                        {((cm.tp / cmTotal) * 100).toFixed(1)}%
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
                        {((cm.fp / cmTotal) * 100).toFixed(1)}%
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
                        {((cm.fn / cmTotal) * 100).toFixed(1)}%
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
                        {((cm.tn / cmTotal) * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-slate-800/70 bg-[#050914] p-3 text-[11px] text-slate-400">
                  <strong className="text-slate-200">Best Tuned Params:</strong>{' '}
                  <code className="font-mono text-blue-300">
                    {JSON.stringify(activeModel.best_params)}
                  </code>
                </div>
              </div>
            ) : null}
          </section>

          {/* Live Prediction Workbench (Real Observation BLS + Manual Simulator) */}
          <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
            <div className="flex flex-col gap-3 border-b border-slate-800/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Live Prediction Interface ({activeModel.model_name})
                </h2>
                <p className="text-xs text-slate-400">
                  Score a real processed Kepler/TESS light curve end-to-end via
                  Astropy BLS, or test custom physical transit parameters.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-800 bg-[#050914] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setPredictTab('observation')}
                  className={`rounded-lg px-3 py-1.5 font-medium transition ${
                    predictTab === 'observation'
                      ? 'bg-blue-500/20 text-blue-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  From Real Observation
                </button>
                <button
                  type="button"
                  onClick={() => setPredictTab('manual')}
                  className={`rounded-lg px-3 py-1.5 font-medium transition ${
                    predictTab === 'manual'
                      ? 'bg-violet-500/20 text-violet-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Manual Parameters
                </button>
              </div>
            </div>

            {predictTab === 'observation' ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-400">
                    Quick Real Targets:
                  </span>
                  {TARGET_PRESETS.map((p) => (
                    <button
                      key={p.target}
                      type="button"
                      onClick={() => {
                        setObsTargetInput(p.target);
                        setObsCatalog(p.catalog);
                        setObsMission(p.mission);
                        void handleRunObservationPrediction(
                          p.target,
                          p.mission,
                          p.catalog
                        );
                      }}
                      className="rounded-lg border border-slate-800 bg-[#050914] px-2.5 py-1 font-mono text-[11px] text-slate-300 transition hover:border-blue-500/40 hover:text-white"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleRunObservationPrediction(
                      obsTargetInput,
                      undefined,
                      obsTargetInput
                    );
                  }}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <SearchInput
                    value={obsTargetInput}
                    onChange={setObsTargetInput}
                    placeholder="Enter KIC, TIC, or host star (e.g. KIC 10666592, Kepler-8)..."
                    ariaLabel="Target for ML scoring"
                    className="flex-1"
                  />
                  <button
                    type="submit"
                    disabled={obsPredLoading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-500/15 px-4 py-2 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {obsPredLoading
                      ? 'Running BLS + ML...'
                      : 'Run BLS & Predict'}
                  </button>
                </form>

                {obsPredError ? (
                  <ErrorState
                    compact
                    message={obsPredError}
                    onRetry={() => void handleRunObservationPrediction()}
                  />
                ) : obsPrediction ? (
                  <div className="grid gap-4 rounded-xl border border-slate-800 bg-[#050914] p-4 lg:grid-cols-12">
                    <div className="space-y-2 lg:col-span-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            obsPrediction.prediction
                              .planet_candidate_probability >= 0.5
                              ? 'emerald'
                              : 'rose'
                          }
                        >
                          {obsPrediction.prediction.predicted_label}
                        </Badge>
                        <Badge variant="violet">
                          {obsPrediction.prediction.priority_tier}
                        </Badge>
                      </div>
                      <p className="font-mono text-3xl font-bold text-white tabular-nums">
                        {(
                          obsPrediction.prediction
                            .planet_candidate_probability * 100
                        ).toFixed(1)}
                        %
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Planet-like triage probability ·{' '}
                        {obsPrediction.fits_filename} (
                        {obsPrediction.sector_or_quarter})
                      </p>
                    </div>

                    <div className="space-y-2 lg:col-span-7">
                      <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                        <div className="rounded-lg bg-slate-900/90 p-2.5">
                          <dt className="text-slate-400">BLS Period</dt>
                          <dd className="mt-0.5 font-mono text-blue-300">
                            {obsPrediction.bls_period_days.toFixed(4)} d
                          </dd>
                        </div>
                        <div className="rounded-lg bg-slate-900/90 p-2.5">
                          <dt className="text-slate-400">BLS Depth</dt>
                          <dd className="mt-0.5 font-mono text-slate-100">
                            {Math.round(obsPrediction.bls_depth_ppm)} ppm
                          </dd>
                        </div>
                        <div className="rounded-lg bg-slate-900/90 p-2.5">
                          <dt className="text-slate-400">BLS SNR</dt>
                          <dd className="mt-0.5 font-mono text-slate-100">
                            {obsPrediction.bls_snr.toFixed(1)}
                          </dd>
                        </div>
                        <div className="rounded-lg bg-slate-900/90 p-2.5">
                          <dt className="text-slate-400">NASA Ref</dt>
                          <dd className="mt-0.5 truncate font-mono text-emerald-300">
                            {obsPrediction.catalog_planet_name || 'Unmatched'}
                          </dd>
                        </div>
                      </dl>
                      <p className="text-[11px] leading-relaxed text-amber-200/90">
                        {obsPrediction.prediction.scientific_disclaimer}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void handleSaveMlPrediction(
                            obsPrediction.target_query,
                            obsPrediction.prediction,
                            obsPrediction.fits_filename
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-[11px] font-medium text-blue-100 transition hover:bg-blue-500/25"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save Prediction to History
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <form
                  onSubmit={handleRunManualPrediction}
                  className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                >
                  {[
                    ['Period (days)', mPeriod, setMPeriod],
                    ['Duration (hours)', mDuration, setMDuration],
                    ['Depth (ppm)', mDepth, setMDepth],
                    ['Transit SNR', mSnr, setMSnr],
                    ['Impact Param (b)', mImpact, setMImpact],
                    ['Stellar Teff (K)', mSteff, setMSteff],
                    ['Stellar Radius (R☉)', mSrad, setMSrad],
                  ].map(([label, val, setter]) => (
                    <label key={label as string} className="space-y-1 text-xs">
                      <span className="text-slate-400">{label as string}</span>
                      <input
                        type="number"
                        step="any"
                        value={val as string}
                        onChange={(e) =>
                          (setter as (v: string) => void)(e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-800 bg-[#050914] px-3 py-2 font-mono text-xs text-slate-100 focus:border-blue-500/60 focus:outline-none"
                      />
                    </label>
                  ))}
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={manualLoading}
                      className="w-full rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-500/25 disabled:opacity-50"
                    >
                      {manualLoading ? 'Scoring...' : 'Predict Score'}
                    </button>
                  </div>
                </form>

                {manualError ? (
                  <ErrorState compact message={manualError} />
                ) : manualPrediction ? (
                  <div className="rounded-xl border border-slate-800 bg-[#050914] p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            manualPrediction.planet_candidate_probability >= 0.5
                              ? 'emerald'
                              : 'rose'
                          }
                        >
                          {manualPrediction.predicted_label}
                        </Badge>
                        <Badge variant="violet">
                          {manualPrediction.priority_tier}
                        </Badge>
                      </div>
                      <span className="font-mono text-xl font-bold text-white tabular-nums">
                        {(
                          manualPrediction.planet_candidate_probability * 100
                        ).toFixed(1)}
                        %
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-amber-200/90">
                      {manualPrediction.scientific_disclaimer}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void handleSaveMlPrediction(
                          `Manual (P=${mPeriod}d, ${mDepth}ppm)`,
                          manualPrediction
                        )
                      }
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-[11px] font-medium text-blue-100 transition hover:bg-blue-500/25"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Prediction to History
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          {/* Held-Out NASA Candidate Cohort Triage Table + Scientific Limitations */}
          <section className="grid gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <DataTable
                title="Held-Out NASA CANDIDATE Cohort — Exploratory Triage Scores"
                subtitle={`${metrics.candidate_cohort_scoring.total_candidates_scored.toLocaleString()} unconfirmed NASA candidates excluded from training (${metrics.candidate_cohort_scoring.high_priority_ge_0_7} high-priority ≥ 70%).`}
                data={metrics.candidate_cohort_scoring.sample_predictions}
                columns={candidateColumns}
                rowKey={(r) => r.kepoi_name}
                isDemo={false}
                searchable={false}
              />
            </div>

            <div className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 xl:col-span-5">
              <h2 className="border-b border-slate-800/70 pb-3 text-sm font-semibold text-white">
                Documented Model Limitations
              </h2>
              <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-slate-300">
                {metrics.limitations.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
