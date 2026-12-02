import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const ToastContainer: React.FC = () => {
  const toasts = useWorkbenchStore((s) => s.toasts);
  const dismissToast = useWorkbenchStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-9 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'warning'
            ? AlertCircle
            : toast.variant === 'success'
              ? CheckCircle2
              : Info;
        const iconColor =
          toast.variant === 'warning'
            ? 'text-status-warning'
            : toast.variant === 'success'
              ? 'text-status-success'
              : 'text-accent-primary';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-md border border-border-subtle bg-elevated px-3 py-2.5 shadow-xl"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-text-primary leading-tight">
                {toast.title}
              </p>
              {toast.description && (
                <p className="text-[11px] text-text-secondary mt-0.5 leading-snug">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-text-muted hover:text-text-primary p-0.5 rounded"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
