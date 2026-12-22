import type { LucideIcon } from 'lucide-react';

type AccentTone = 'blue' | 'violet' | 'cyan' | 'emerald';

interface StatCardProps {
  label: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  icon: LucideIcon;
  accent?: AccentTone;
  isDemo?: boolean;
}

const ACCENT_ICON_CLASSES: Record<AccentTone, string> = {
  blue: 'border-blue-500/30 bg-blue-500/10 text-blue-400',
  violet: 'border-violet-500/30 bg-violet-500/10 text-violet-400',
  cyan: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
};

const ACCENT_GLOW_CLASSES: Record<AccentTone, string> = {
  blue: 'from-blue-500/10 via-transparent to-transparent',
  violet: 'from-violet-500/10 via-transparent to-transparent',
  cyan: 'from-sky-500/10 via-transparent to-transparent',
  emerald: 'from-emerald-500/10 via-transparent to-transparent',
};

export function StatCard({
  label,
  value,
  unit,
  subtitle,
  icon: Icon,
  accent = 'blue',
  isDemo = true,
}: StatCardProps) {
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-5 transition hover:border-slate-700/90">
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${ACCENT_GLOW_CLASSES[accent]} opacity-70`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-xs font-medium uppercase tracking-wider text-slate-400">
              {label}
            </p>
            {isDemo ? (
              <span className="rounded border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.2 font-mono text-[9px] uppercase tracking-wider text-violet-300">
                Demo
              </span>
            ) : null}
          </div>
          <div className="flex items-baseline gap-1.5 pt-1">
            <span className="font-mono text-2xl font-semibold tracking-tight text-white tabular-nums">
              {value}
            </span>
            {unit ? (
              <span className="font-mono text-xs text-slate-400">{unit}</span>
            ) : null}
          </div>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${ACCENT_ICON_CLASSES[accent]}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      {subtitle ? (
        <p className="relative mt-3 truncate text-xs text-slate-400">
          {subtitle}
        </p>
      ) : null}
    </article>
  );
}
