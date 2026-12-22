import { FlaskConical, Info } from 'lucide-react';
import { Badge } from './Badge';

interface DemoBadgeProps {
  label?: string;
  className?: string;
}

export function DemoBadge({
  label = 'Demonstration Data',
  className = '',
}: DemoBadgeProps) {
  return (
    <Badge variant="demo" className={className}>
      <FlaskConical className="h-3 w-3 text-violet-300" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

interface DemoDataBannerProps {
  context?: string;
  className?: string;
}

export function DemoDataBanner({
  context = 'Charts, tables, and metrics shown below use synthetic demonstration placeholders for UI design validation. Live NASA Kepler/TESS light curves and ML inference will replace these placeholders in upcoming backend phases.',
  className = '',
}: DemoDataBannerProps) {
  return (
    <div
      role="note"
      aria-label="Demonstration data notice"
      className={`flex flex-col gap-2 rounded-xl border border-violet-500/25 bg-gradient-to-r from-violet-950/45 via-slate-900/75 to-blue-950/40 px-4 py-3 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-violet-400 sm:mt-0"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <span className="font-semibold text-violet-200">
            Demonstration Mode:
          </span>{' '}
          {context}
        </p>
      </div>
      <DemoBadge className="self-start sm:self-center shrink-0" />
    </div>
  );
}
