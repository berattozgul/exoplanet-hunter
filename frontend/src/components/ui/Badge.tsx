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
  default: 'border-[#2b303c] bg-[#181b22] text-[#a5adb9]',
  blue: 'border-[#2f4569] bg-[#142033] text-[#8eb4f5]',
  violet: 'border-[#3a3656] bg-[#1b1929] text-[#b4abdc]',
  emerald: 'border-[#234737] bg-[#11241c] text-[#78c99e]',
  amber: 'border-[#4d3d20] bg-[#241d10] text-[#e0b467]',
  rose: 'border-[#4d282c] bg-[#241315] text-[#e28b92]',
  demo: 'border-[#3c3852] bg-[#1a1826] text-[#bab2db]',
};

export function Badge({
  children,
  variant = 'default',
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
