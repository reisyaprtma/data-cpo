import React from 'react';

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  tone = 'neutral',
  className = '',
}) => {
  const toneClass =
    tone === 'accent'
      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
      : tone === 'success'
        ? 'bg-[var(--success-soft)] text-[var(--success)]'
        : tone === 'warning'
          ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
          : tone === 'danger'
            ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[2px] border-0 px-2 py-0.5 text-xs font-medium whitespace-nowrap ${toneClass} ${className}`}
    >
      {children}
    </span>
  );
};
