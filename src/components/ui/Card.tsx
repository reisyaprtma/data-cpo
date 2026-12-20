import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  padded = true,
}) => {
  return (
    <div
      className={`rounded-none bg-[var(--bg-surface)] ${
        padded ? 'p-6' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};
