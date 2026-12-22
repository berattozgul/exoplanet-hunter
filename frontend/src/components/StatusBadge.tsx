interface StatusBadgeProps {
  status: 'online' | 'offline' | 'loading';
  label: string;
}

const STATUS_STYLES: Record<StatusBadgeProps['status'], string> = {
  online: 'border-[#234737] bg-[#11241c] text-[#82cfA5]',
  offline: 'border-[#4d282c] bg-[#241315] text-[#e28b92]',
  loading: 'border-[#4d3d20] bg-[#241d10] text-[#e0b467]',
};

const DOT_STYLES: Record<StatusBadgeProps['status'], string> = {
  online: 'bg-[#52b788]',
  offline: 'bg-[#d96c6c]',
  loading: 'bg-[#d99b43] animate-pulse',
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium ${STATUS_STYLES[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[status]}`} />
      {label}
    </span>
  );
}
