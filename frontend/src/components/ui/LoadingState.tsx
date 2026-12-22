import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
  subMessage?: string;
  compact?: boolean;
}

export function LoadingState({
  message = 'Loading observation data...',
  subMessage = 'Reading photometry and catalog records.',
  compact = false,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center rounded-lg border border-[#222630] bg-[#0e1015] text-center ${
        compact ? 'px-4 py-7' : 'px-6 py-12'
      }`}
    >
      <Loader2
        className="h-5 w-5 animate-spin text-[#6c98eb]"
        aria-hidden="true"
      />
      <p className="mt-2.5 text-xs font-medium text-[#d8dde6]">{message}</p>
      {subMessage ? (
        <p className="mt-1 max-w-md font-mono text-[11px] text-[#757d8f]">
          {subMessage}
        </p>
      ) : null}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-lg border border-[#222630] bg-[#12141a] p-4">
      <div className="h-3 w-24 rounded bg-[#1e222c]" />
      <div className="mt-3 h-6 w-20 rounded bg-[#252a36]" />
      <div className="mt-3 h-2.5 w-36 rounded bg-[#1b1f28]" />
    </div>
  );
}

export function SkeletonChart({ height = 280 }: { height?: number }) {
  return (
    <div
      style={{ height }}
      className="flex animate-pulse flex-col justify-between rounded-md border border-[#1f232c] bg-[#0e1015] p-4"
    >
      <div className="flex justify-between">
        <div className="h-2.5 w-32 rounded bg-[#1d212b]" />
        <div className="h-2.5 w-16 rounded bg-[#1d212b]" />
      </div>
      <div className="flex items-end gap-2 pt-6">
        {[34, 58, 42, 70, 50, 76, 40, 62, 48, 68, 54, 38].map((bar, idx) => (
          <div
            key={idx}
            style={{ height: `${bar}%` }}
            className="flex-1 rounded-t bg-[#191d26]"
          />
        ))}
      </div>
      <div className="flex justify-between pt-2">
        <div className="h-2 w-12 rounded bg-[#1d212b]" />
        <div className="h-2 w-12 rounded bg-[#1d212b]" />
        <div className="h-2 w-12 rounded bg-[#1d212b]" />
      </div>
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-2 p-4">
      <div className="h-8 rounded bg-[#1a1e28]" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-10 rounded bg-[#151820]" />
      ))}
    </div>
  );
}
