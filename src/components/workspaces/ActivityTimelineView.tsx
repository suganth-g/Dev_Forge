import React, { useMemo, useState } from 'react';
import {
  Activity,
  Clock,
  FileCode2,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { ActivityCategory } from '@/types/ide';

const CATEGORIES: Array<'all' | ActivityCategory> = [
  'all',
  'workspace',
  'editor',
  'git',
  'integration',
  'extension',
  'api',
  'webhook',
  'backup',
];

const STATUS_DOT: Record<string, string> = {
  success: 'bg-status-success',
  warning: 'bg-status-warning',
  error: 'bg-status-error',
  info: 'bg-accent-primary',
};

export const ActivityTimelineView: React.FC = () => {
  const activities = useWorkbenchStore((s) => s.activities);
  const recentFiles = useWorkbenchStore((s) => s.recentFiles);
  const workspaceProfiles = useWorkbenchStore((s) => s.workspaceProfiles);
  const activeWorkspaceProfileId = useWorkbenchStore(
    (s) => s.activeWorkspaceProfileId
  );

  const clearActivities = useWorkbenchStore((s) => s.clearActivities);
  const clearRecentFiles = useWorkbenchStore((s) => s.clearRecentFiles);
  const openFileAtLocation = useWorkbenchStore((s) => s.openFileAtLocation);
  const toggleFavoriteFile = useWorkbenchStore((s) => s.toggleFavoriteFile);

  const [category, setCategory] = useState<'all' | ActivityCategory>('all');
  const [query, setQuery] = useState('');

  const activeProfile = workspaceProfiles.find(
    (w) => w.id === activeWorkspaceProfileId
  );
  const favoriteFiles = activeProfile?.favoriteFiles ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activities.filter((act) => {
      if (category !== 'all' && act.category !== category) return false;
      if (!q) return true;
      return (
        act.action.toLowerCase().includes(q) ||
        act.detail.toLowerCase().includes(q) ||
        (act.workspaceName ?? '').toLowerCase().includes(q)
      );
    });
  }, [activities, category, query]);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-accent-primary" />
          <span className="text-xs font-semibold text-text-primary">
            Activity Timeline &amp; Productivity
          </span>
        </div>

        <button
          type="button"
          onClick={() => void clearActivities()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-border-subtle bg-app hover:bg-hover text-text-secondary hover:text-status-error"
        >
          <Trash2 className="w-3 h-3" />
          <span>Clear Timeline</span>
        </button>
      </div>

      {/* Filters */}
      <div className="p-4 border-b border-border-subtle bg-panel/40 space-y-2.5">
        <div className="flex items-center gap-2 px-2.5 h-8 rounded border border-border-subtle bg-app focus-within:border-accent-primary max-w-md">
          <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter activity events..."
            className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize border shrink-0 transition-colors ${
                category === cat
                  ? 'border-accent-primary bg-active text-accent-primary'
                  : 'border-border-subtle bg-panel text-text-secondary hover:text-text-primary'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Split: Timeline + Recent & Favorite Files */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border-subtle overflow-hidden">
        <div className="lg:col-span-8 overflow-y-auto p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-text-muted">
              No activity events recorded yet. Save files, test APIs, install
              extensions, or run backups to populate your timeline.
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 p-3 rounded-lg border border-border-subtle bg-panel"
              >
                <span
                  className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                    STATUS_DOT[item.status] ?? 'bg-accent-primary'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-text-primary truncate">
                        {item.action}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-mono bg-app border border-border-subtle text-text-muted">
                        {item.category}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-text-muted shrink-0">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-text-secondary mt-1 break-all">
                    {item.detail}
                  </p>
                  {item.workspaceName && (
                    <p className="text-[10px] text-text-muted mt-1">
                      Workspace: {item.workspaceName}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right: Recent Files & Favorites */}
        <div className="lg:col-span-4 overflow-y-auto p-4 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-accent-primary" />
                <span>Recent Files</span>
              </h3>
              {recentFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => void clearRecentFiles()}
                  className="text-[10px] text-text-muted hover:text-text-primary"
                >
                  Clear
                </button>
              )}
            </div>

            {recentFiles.length === 0 ? (
              <p className="text-xs text-text-muted">No recent files yet.</p>
            ) : (
              <div className="space-y-1">
                {recentFiles.slice(0, 12).map((rf) => {
                  const isFav = favoriteFiles.includes(rf.path);
                  return (
                    <div
                      key={`${rf.workspaceId}-${rf.path}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-border-subtle bg-panel text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => void openFileAtLocation(rf.path)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left hover:text-accent-primary"
                      >
                        <FileCode2 className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                        <span className="font-mono text-text-primary truncate">
                          {rf.name}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleFavoriteFile(rf.path)}
                        title="Toggle Favorite File"
                        className="p-0.5 rounded hover:bg-hover shrink-0"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isFav
                              ? 'text-status-warning fill-status-warning'
                              : 'text-text-muted'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-status-warning" />
              <span>Pinned Files</span>
            </h3>
            {favoriteFiles.length === 0 ? (
              <p className="text-xs text-text-muted">
                Click the star beside any recent file to pin it.
              </p>
            ) : (
              <div className="space-y-1">
                {favoriteFiles.map((filePath) => (
                  <button
                    key={filePath}
                    type="button"
                    onClick={() => void openFileAtLocation(filePath)}
                    className="w-full text-left px-2.5 py-1.5 rounded border border-border-subtle bg-panel hover:border-accent-primary/50 text-xs font-mono text-text-primary truncate"
                  >
                    {filePath}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
