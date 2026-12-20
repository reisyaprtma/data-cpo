import React from 'react';

interface BaseFieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

export const Input: React.FC<
  BaseFieldProps & React.InputHTMLAttributes<HTMLInputElement>
> = ({ label, error, hint, required, className = '', id, ...props }) => {
  const inputId = id || `inp-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-xs font-medium text-[var(--text-secondary)]"
      >
        {label}
        {required && <span className="text-[var(--danger)] ml-1">*</span>}
      </label>
      <input
        id={inputId}
        className={`w-full rounded-[2px] border-0 px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors flat-focus ${
          error
            ? 'bg-[var(--danger-soft)]'
            : 'bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
      {!error && hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
};

export const Select: React.FC<
  BaseFieldProps & React.SelectHTMLAttributes<HTMLSelectElement>
> = ({ label, error, hint, required, className = '', id, children, ...props }) => {
  const selectId = id || `sel-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={selectId}
        className="text-xs font-medium text-[var(--text-secondary)]"
      >
        {label}
        {required && <span className="text-[var(--danger)] ml-1">*</span>}
      </label>
      <select
        id={selectId}
        className={`w-full rounded-[2px] border-0 px-3.5 py-2.5 text-sm text-[var(--text-primary)] transition-colors flat-focus ${
          error
            ? 'bg-[var(--danger-soft)]'
            : 'bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
      {!error && hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
};

export const Textarea: React.FC<
  BaseFieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>
> = ({ label, error, hint, required, className = '', id, ...props }) => {
  const areaId = id || `txt-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={areaId}
        className="text-xs font-medium text-[var(--text-secondary)]"
      >
        {label}
        {required && <span className="text-[var(--danger)] ml-1">*</span>}
      </label>
      <textarea
        id={areaId}
        className={`w-full rounded-[2px] border-0 px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors flat-focus ${
          error
            ? 'bg-[var(--danger-soft)]'
            : 'bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
      {!error && hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
};
