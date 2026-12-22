import type { ReactNode } from 'react';
import { DemoBadge } from './DemoDataBanner';
import { ErrorState } from './ErrorState';
import { SkeletonChart } from './LoadingState';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  isDemo?: boolean;
  demoLabel?: string;
  controls?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  minHeight?: number;
  children: ReactNode;
}

export function ChartCard({
  title,
  subtitle,
  isDemo = true,
  demoLabel = 'Demonstration Data',
  controls,
  footer,
  loading = false,
  error = null,
  onRetry,
  minHeight = 290,
  children,
}: ChartCardProps) {
  return (
    <section className="flex flex-col rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 shadow-lg shadow-black/20">
      <div className="flex flex-col gap-3 border-b border-slate-800/70 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-white">
              {title}
            </h2>
            {isDemo ? <DemoBadge label={demoLabel} /> : null}
          </div>
          {subtitle ? (
            <p className="text-xs leading-relaxed text-slate-400">{subtitle}</p>
          ) : null}
        </div>
        {controls ? (
          <div className="flex flex-wrap items-center gap-2">{controls}</div>
        ) : null}
      </div>

      <div className="mt-4 flex-1" style={{ minHeight }}>
        {loading ? (
          <SkeletonChart height={minHeight} />
        ) : error ? (
          <ErrorState message={error} onRetry={onRetry} compact />
        ) : (
          children
        )}
      </div>

      {footer ? (
        <div className="mt-4 border-t border-slate-800/60 pt-3 text-[11px] text-slate-400">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
