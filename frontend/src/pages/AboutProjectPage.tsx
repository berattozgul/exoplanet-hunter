import {
  CheckCircle2,
  CircleDashed,
  Cpu,
  Database,
  Layers,
  Orbit,
  Sparkles,
  Telescope,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { PageHeader } from '../components/ui/PageHeader';

const ARCHITECTURE_STACK = [
  {
    title: 'Frontend Observatory UI',
    icon: Layers,
    accent: 'text-blue-400',
    items: [
      'React 19 + TypeScript + Vite 6',
      'Tailwind CSS v4 dark scientific design system',
      'Recharts interactive photometry & diagnostics charts',
      'Axios API client targeting FastAPI (/api)',
    ],
  },
  {
    title: 'FastAPI Backend Core',
    icon: Cpu,
    accent: 'text-violet-400',
    items: [
      'Modular FastAPI architecture (routes, services, schemas)',
      'Pydantic Settings configuration & CORS middleware',
      'SQLAlchemy ORM + Alembic database migrations',
      'PostgreSQL persistence for targets & vetting runs',
    ],
  },
  {
    title: 'Astrophysics & Signal Engine',
    icon: Telescope,
    accent: 'text-sky-400',
    items: [
      'Lightkurve & Astropy FITS light curve retrieval',
      'Savitzky-Golay detrending & sigma-clipping',
      'Box Least Squares (BLS) periodogram search',
      'Odd-even depth & secondary eclipse vetting checks',
    ],
  },
  {
    title: 'Machine Learning Vetting',
    icon: Sparkles,
    accent: 'text-emerald-400',
    items: [
      'XGBoost & Scikit-learn candidate classifiers',
      'Star-grouped cross-validation to prevent leakage',
      'ROC-AUC, Precision-Recall, & feature attributions',
      'Reproducible experiments in notebooks/ & reports/',
    ],
  },
];

const ROADMAP = [
  {
    phase: 'Phases 1–3',
    title: 'Monorepo, UI Shell & NASA Data Integration',
    status: 'Completed' as const,
    summary:
      'FastAPI modular backend, React + TypeScript + Tailwind observatory UI, NASA Exoplanet Archive TAP, and NASA MAST/STScI FITS retrieval.',
  },
  {
    phase: 'Phases 4–6',
    title: 'Light Curve Analysis, Astropy BLS & ML Vetting',
    status: 'Completed' as const,
    summary:
      'QUALITY bitmask cleaning, transit-preserving Savitzky-Golay detrending, Plotly visualizations, Astropy BoxLeastSquares, and star-grouped XGBoost/RF/LR classifiers on 9,564 NASA KOIs.',
  },
  {
    phase: 'Phases 7–8',
    title: 'File-Based Storage & Full-Stack Integration',
    status: 'Completed' as const,
    summary:
      'Zero-database FITS/Parquet/CSV/JSON analysis history, CSV/JSON exports, modular API services, toast notifications, and live end-to-end verification.',
  },
];

export function AboutProjectPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Scientific Overview"
        title="About Exoplanet Hunter"
        description="End-to-end astronomical photometry, transit detection, and machine-learning candidate vetting platform built for transparent exoplanet analysis."
        showDemoBadge={false}
      />

      {/* Scientific Background */}
      <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-6">
        <div className="flex items-center gap-2.5">
          <Orbit className="h-5 w-5 text-blue-400" />
          <h2 className="text-base font-semibold text-white">
            Transit Photometry Methodology
          </h2>
        </div>
        <div className="mt-3 grid gap-6 text-sm leading-relaxed text-slate-300 lg:grid-cols-2">
          <p>
            When an exoplanet orbits across the face of its host star from our
            line of sight, it temporarily blocks a tiny fraction of the
            star&apos;s light. Missions such as NASA&apos;s{' '}
            <strong className="font-medium text-white">Kepler</strong>,{' '}
            <strong className="font-medium text-white">K2</strong>, and{' '}
            <strong className="font-medium text-white">TESS</strong> record
            high-precision stellar brightness measurements over weeks to years,
            producing photometric time series known as{' '}
            <strong className="font-medium text-white">light curves</strong>.
          </p>
          <p>
            Exoplanet Hunter is designed to streamline the complete scientific
            workflow: cleaning instrumental drift and stellar variability,
            scanning for periodic box-like dips via Box Least Squares (BLS)
            periodograms, extracting physical vetting features, and using
            supervised machine learning models to separate genuine planetary
            candidates from eclipsing binaries and systematic false positives.
          </p>
        </div>
      </section>

      {/* Architecture Grid */}
      <section className="grid gap-4 md:grid-cols-2">
        {ARCHITECTURE_STACK.map((block) => {
          const Icon = block.icon;
          return (
            <article
              key={block.title}
              className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5"
            >
              <div className="flex items-center gap-2.5 border-b border-slate-800/70 pb-3">
                <Icon className={`h-4 w-4 ${block.accent}`} />
                <h3 className="text-sm font-semibold text-white">
                  {block.title}
                </h3>
              </div>
              <ul className="mt-3.5 space-y-2 text-xs text-slate-300">
                {block.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400/80" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>

      {/* Roadmap */}
      <section className="rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-800/70 pb-3">
          <Database className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-white">
            Development Roadmap & Scientific Integrity Policy
          </h2>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {ROADMAP.map((step) => (
            <div
              key={step.phase}
              className="rounded-xl border border-slate-800/80 bg-[#050914] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-blue-300">
                  {step.phase}
                </span>
                <Badge
                  variant={
                    step.status === 'Completed'
                      ? 'emerald'
                      : step.status === 'Active'
                        ? 'blue'
                        : 'default'
                  }
                >
                  {step.status === 'Completed' ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <CircleDashed className="h-3 w-3" />
                  )}
                  {step.status}
                </Badge>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-white">
                {step.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                {step.summary}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-5 rounded-xl border border-violet-500/20 bg-violet-950/20 px-4 py-3 text-xs leading-relaxed text-slate-300">
          <strong className="text-violet-200">Data Integrity Standard:</strong>{' '}
          Until live NASA Exoplanet Archive, MAST, and Lightkurve pipelines are
          connected, all placeholder metrics and synthetic signals in the UI are
          explicitly marked as <em>Demonstration Data</em> so visual layouts are
          never conflated with real astronomical measurements.
        </p>
      </section>
    </div>
  );
}
