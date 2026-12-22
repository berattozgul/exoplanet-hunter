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
  isDemo = false,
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
    <section className="flex flex-col rounded-lg border border-[#222630] bg-[#12141a] p-4 sm:p-5">
      <div className="flex flex-col gap-3 border-b border-[#1f232c] pb-3.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[14px] font-semibold tracking-tight text-[#f0f2f6]">
              {title}
            </h2>
            {isDemo ? <DemoBadge label={demoLabel} /> : null}
          </div>
          {subtitle ? (
            <p className="text-xs leading-relaxed text-[#848c9c]">{subtitle}</p>
          ) : null}
        </div>
        {controls ? (
          <div className="flex flex-wrap items-center gap-1.5">{controls}</div>
        ) : null}
      </div>

      <div className="mt-3.5 flex-1" style={{ minHeight }}>
        {loading ? (
          <SkeletonChart height={minHeight} />
        ) : error ? (
          <ErrorState message={error} onRetry={onRetry} compact />
        ) : (
          children
        )}
      </div>

      {footer ? (
        <div className="mt-3 border-t border-[#1d212a] pt-2.5 text-[11px] text-[#757d8f]">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
