import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  details?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
}

export function ErrorState({
  title = 'Telemetry Request Failed',
  message,
  details,
  onRetry,
  retryLabel = 'Retry Connection',
  compact = false,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-950/15 text-center ${
        compact ? 'px-4 py-7' : 'px-6 py-12'
      }`}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10">
        <AlertTriangle className="h-5 w-5 text-rose-400" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-rose-200">{title}</h3>
      <p className="mt-1 max-w-lg text-xs leading-relaxed text-slate-300">
        {message}
      </p>
      {details ? (
        <code className="mt-3 max-w-full overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 font-mono text-[11px] text-rose-300">
          {details}
        </code>
      ) : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-100 transition hover:bg-rose-500/25"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
