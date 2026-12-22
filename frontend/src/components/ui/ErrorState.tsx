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
  title = 'Request Failed',
  message,
  details,
  onRetry,
  retryLabel = 'Retry',
  compact = false,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-lg border border-[#4d282c] bg-[#1a1012] text-center ${
        compact ? 'px-4 py-6' : 'px-6 py-10'
      }`}
    >
      <AlertTriangle className="h-5 w-5 text-[#d96c6c]" aria-hidden="true" />
      <h3 className="mt-2.5 text-xs font-semibold text-[#f0b4b9]">{title}</h3>
      <p className="mt-1 max-w-lg text-xs leading-relaxed text-[#b8bfc9]">
        {message}
      </p>
      {details ? (
        <code className="mt-2.5 max-w-full overflow-x-auto rounded border border-[#3a2024] bg-[#120b0c] px-2.5 py-1 font-mono text-[11px] text-[#e28b92]">
          {details}
        </code>
      ) : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3.5 inline-flex items-center gap-1.5 rounded-md border border-[#5c3035] bg-[#2a1518] px-3 py-1.5 text-xs font-medium text-[#f2c8cb] transition hover:bg-[#381c20]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
