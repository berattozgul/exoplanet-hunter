import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
  subMessage?: string;
  compact?: boolean;
}

export function LoadingState({
  message = 'Synchronizing observatory telemetry...',
  subMessage = 'Preparing photometric time-series and catalog views.',
  compact = false,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#070c1a]/80 text-center ${
        compact ? 'px-4 py-8' : 'px-6 py-14'
      }`}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-blue-500/30 bg-blue-500/10">
        <Loader2
          className="h-5 w-5 animate-spin text-blue-400"
          aria-hidden="true"
        />
      </div>
      <p className="mt-3 text-sm font-medium text-slate-200">{message}</p>
      {subMessage ? (
        <p className="mt-1 max-w-md text-xs text-slate-400">{subMessage}</p>
      ) : null}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5">
      <div className="flex items-start justify-between">
        <div className="space-y-2.5">
          <div className="h-3 w-28 rounded bg-slate-800" />
          <div className="h-7 w-20 rounded bg-slate-800/90" />
        </div>
        <div className="h-10 w-10 rounded-xl bg-slate-800" />
      </div>
      <div className="mt-4 h-3 w-40 rounded bg-slate-800/70" />
    </div>
  );
}

export function SkeletonChart({ height = 280 }: { height?: number }) {
  return (
    <div
      style={{ height }}
      className="flex animate-pulse flex-col justify-between rounded-xl border border-slate-800/70 bg-slate-950/60 p-4"
    >
      <div className="flex justify-between">
        <div className="h-3 w-36 rounded bg-slate-800" />
        <div className="h-3 w-20 rounded bg-slate-800" />
      </div>
      <div className="flex items-end gap-2 pt-6">
        {[38, 62, 48, 75, 55, 82, 44, 68, 52, 74, 60, 42].map((bar, idx) => (
          <div
            key={idx}
            style={{ height: `${bar}%` }}
            className="flex-1 rounded-t bg-slate-800/60"
          />
        ))}
      </div>
      <div className="flex justify-between pt-2">
        <div className="h-2.5 w-14 rounded bg-slate-800" />
        <div className="h-2.5 w-14 rounded bg-slate-800" />
        <div className="h-2.5 w-14 rounded bg-slate-800" />
      </div>
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-2.5 p-4">
      <div className="h-9 rounded-lg bg-slate-800/70" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-11 rounded-lg bg-slate-900/90" />
      ))}
    </div>
  );
}
