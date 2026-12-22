interface StatusBadgeProps {
  status: 'online' | 'offline' | 'loading';
  label: string;
}

const STATUS_STYLES: Record<StatusBadgeProps['status'], string> = {
  online: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  offline: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  loading: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
};

const DOT_STYLES: Record<StatusBadgeProps['status'], string> = {
  online: 'bg-emerald-400',
  offline: 'bg-rose-400',
  loading: 'bg-amber-400 animate-pulse',
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      <span className={`h-2 w-2 rounded-full ${DOT_STYLES[status]}`} />
      {label}
    </span>
  );
}
