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

const ACCENT_ICON_COLOR: Record<AccentTone, string> = {
  blue: 'text-[#6c98eb]',
  violet: 'text-[#a89ed4]',
  cyan: 'text-[#7ab3cf]',
  emerald: 'text-[#5eb58a]',
};

export function StatCard({
  label,
  value,
  unit,
  subtitle,
  icon: Icon,
  accent = 'blue',
  isDemo = false,
}: StatCardProps) {
  return (
    <article className="rounded-lg border border-[#222630] bg-[#12141a] px-4 py-3.5 transition-colors hover:border-[#2e3442]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-xs font-medium text-[#8d95a5]">{label}</p>
          {isDemo ? (
            <span className="rounded border border-[#3a3656] bg-[#1b1929] px-1.5 py-0.2 font-mono text-[9px] text-[#b4abdc]">
              Demo
            </span>
          ) : null}
        </div>
        <Icon
          className={`h-3.5 w-3.5 shrink-0 ${ACCENT_ICON_COLOR[accent]}`}
          aria-hidden="true"
        />
      </div>

      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="font-mono text-2xl font-semibold tracking-tight text-[#f2f4f8] tabular-nums">
          {value}
        </span>
        {unit ? (
          <span className="font-mono text-xs text-[#7c8496]">{unit}</span>
        ) : null}
      </div>

      {subtitle ? (
        <p className="mt-1.5 truncate text-[11px] text-[#757d8f]">{subtitle}</p>
      ) : null}
    </article>
  );
}
