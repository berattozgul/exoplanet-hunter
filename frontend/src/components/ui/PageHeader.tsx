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
  showDemoBadge = false,
  actions,
}: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-[#222630] pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="space-y-1">
        {eyebrow || showDemoBadge ? (
          <div className="flex flex-wrap items-center gap-2">
            {eyebrow ? (
              <span className="font-mono text-[11px] text-[#7c8496]">
                {eyebrow}
              </span>
            ) : null}
            {showDemoBadge ? <DemoBadge label="Demonstration Layout" /> : null}
          </div>
        ) : null}
        <h1 className="text-xl font-semibold tracking-tight text-[#f2f4f8] sm:text-2xl">
          {title}
        </h1>
        <p className="max-w-3xl text-[13px] leading-relaxed text-[#8d95a5]">
          {description}
        </p>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}
