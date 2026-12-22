import { StatusBadge } from '../components/StatusBadge';
import { useHealthCheck } from '../hooks/useHealthCheck';

export function HomePage() {
  const { data, loading, error, refresh } = useHealthCheck();

  const badgeStatus = loading ? 'loading' : data ? 'online' : 'offline';
  const badgeLabel = loading
    ? 'Checking API...'
    : data
      ? `API Online (${data.version})`
      : 'API Offline';

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
              Monorepo Workspace
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
              Exoplanet Hunter
            </h1>
          </div>
          <StatusBadge status={badgeStatus} label={badgeLabel} />
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-400">
          Light-curve transit analysis and exoplanet candidate classification
          platform built with FastAPI, Lightkurve, and React + TypeScript.
        </p>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">
              Backend Health (
              <code className="font-mono text-indigo-300">/api/health</code>)
            </h2>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
            >
              {loading ? 'Checking...' : 'Refresh'}
            </button>
          </div>

          {data ? (
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-slate-900 p-3">
                <dt className="text-slate-400">Service</dt>
                <dd className="mt-1 font-medium text-slate-100">
                  {data.service}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-900 p-3">
                <dt className="text-slate-400">Environment</dt>
                <dd className="mt-1 font-medium text-slate-100">
                  {data.environment}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-900 p-3">
                <dt className="text-slate-400">Status</dt>
                <dd className="mt-1 font-medium text-emerald-400">
                  {data.status}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-900 p-3">
                <dt className="text-slate-400">Timestamp</dt>
                <dd className="mt-1 font-mono text-slate-200">
                  {new Date(data.timestamp).toLocaleString()}
                </dd>
              </div>
            </dl>
          ) : error ? (
            <p className="mt-3 text-xs text-rose-400">
              Connection failed: {error}. Start the FastAPI server at{' '}
              <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">
                http://localhost:8000
              </code>
              .
            </p>
          ) : null}
        </div>
      </div>
    </main>
  );
}
