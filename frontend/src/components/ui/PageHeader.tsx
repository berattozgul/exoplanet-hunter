import type { ReactNode } from 'react';
import { DemoBadge } from './DemoDataBanner';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description: string;
  showDemoBadge?: boolean;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  showDemoBadge = true,
  actions,
}: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b border-slate-800/80 pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {eyebrow ? (
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-400">
              {eyebrow}
            </span>
          ) : null}
          {showDemoBadge ? <DemoBadge label="Demonstration Layout" /> : null}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {title}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-400">
          {description}
        </p>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      ) : null}
    </header>
  );
}
