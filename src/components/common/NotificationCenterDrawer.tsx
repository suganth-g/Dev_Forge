import React from 'react';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Info,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { NavModule } from '@/types/ide';

export const NotificationCenterDrawer: React.FC = () => {
  const open = useWorkbenchStore((s) => s.notificationCenterOpen);
  const notifications = useWorkbenchStore((s) => s.notifications);
  const setOpen = useWorkbenchStore((s) => s.setNotificationCenterOpen);
  const markRead = useWorkbenchStore((s) => s.markNotificationRead);
  const markAllRead = useWorkbenchStore((s) => s.markAllNotificationsRead);
  const clearAll = useWorkbenchStore((s) => s.clearNotifications);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onMouseDown={() => setOpen(false)}
    >
      <aside
        aria-label="Developer Notification Center"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-sm h-full border-l border-border-subtle bg-panel shadow-2xl flex flex-col"
      >
        <div className="h-10 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-elevated">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-accent-primary" />
            <span className="text-xs font-semibold text-text-primary">
              Notifications
            </span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-accent-primary text-[#0D1117]">
                {unreadCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {notifications.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={markAllRead}
                  title="Mark all as read"
                  className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  title="Clear all notifications"
                  className="p-1.5 rounded text-text-secondary hover:text-status-error hover:bg-hover"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              title="Close Notifications"
              className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {notifications.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-text-muted">
              <Bell className="w-7 h-7 mb-2 opacity-40" />
              <p className="text-xs font-medium text-text-secondary">
                No notifications
              </p>
              <p className="text-[11px] mt-0.5">
                Extension updates, backup alerts, integration warnings, and
                webhook notifications appear here.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const Icon =
                n.severity === 'success'
                  ? CheckCircle2
                  : n.severity === 'warning' || n.severity === 'error'
                    ? AlertCircle
                    : Info;
              const iconColor =
                n.severity === 'success'
                  ? 'text-status-success'
                  : n.severity === 'error'
                    ? 'text-status-error'
                    : n.severity === 'warning'
                      ? 'text-status-warning'
                      : 'text-accent-primary';

              return (
                <div
                  key={n.id}
                  onClick={() => markRead(n.id)}
                  className={`p-3 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                    n.read
                      ? 'border-border-subtle bg-app/60 opacity-80'
                      : 'border-accent-primary/40 bg-elevated'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-text-primary truncate">
                          {n.title}
                        </p>
                        <span className="text-[10px] font-mono text-text-muted shrink-0">
                          {new Date(n.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-secondary mt-0.5 leading-snug">
                        {n.message}
                      </p>
                    </div>
                  </div>

                  {n.actionLabel && n.actionModule && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markRead(n.id);
                          setActiveModule(n.actionModule as NavModule);
                          setOpen(false);
                        }}
                        className="px-2 py-0.5 rounded text-[11px] font-medium bg-accent-primary/15 text-accent-primary hover:bg-accent-primary/25"
                      >
                        {n.actionLabel}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
