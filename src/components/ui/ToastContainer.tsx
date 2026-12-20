import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[500] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-start gap-2.5 bg-[#1A1A1A] dark:bg-[#26262E] text-white px-4 py-3 text-sm"
        >
          {t.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
          )}
          {t.type === 'error' && (
            <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
          )}
          {t.type === 'info' && (
            <Info className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" />
          )}
          <span className="flex-1 text-xs leading-relaxed">{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-white/60 hover:text-white"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
