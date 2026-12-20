import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const sizeClass =
    size === 'sm'
      ? 'px-3.5 py-2 text-xs gap-1.5 min-h-[36px]'
      : size === 'lg'
        ? 'px-5 py-3 text-sm gap-2 min-h-[44px]'
        : 'px-4 py-2.5 text-sm gap-2 min-h-[40px]';

  const variantClass =
    variant === 'primary'
      ? 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:translate-y-[-1px]'
      : variant === 'danger'
        ? 'bg-[var(--danger)] text-white hover:opacity-90 active:translate-y-[-1px]'
        : variant === 'secondary'
          ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]';

  return (
    <button
      className={`inline-flex items-center justify-center rounded-none border-0 font-semibold transition-colors duration-150 disabled:opacity-50 flat-focus ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
