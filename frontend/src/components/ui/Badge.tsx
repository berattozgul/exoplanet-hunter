import type { ReactNode } from 'react';

export type BadgeVariant =
  | 'default'
  | 'blue'
  | 'violet'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'demo';

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: 'border-slate-700/80 bg-slate-800/70 text-slate-300',
  blue: 'border-blue-500/35 bg-blue-500/10 text-blue-300',
  violet: 'border-violet-500/35 bg-violet-500/10 text-violet-300',
  emerald: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  amber: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  rose: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
  demo: 'border-violet-400/35 bg-violet-500/15 text-violet-200',
};

export function Badge({
  children,
  variant = 'default',
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
