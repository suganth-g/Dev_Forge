import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FolderGit2, FolderInput, Search, Star } from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const QuickProjectSwitcherModal: React.FC = () => {
  const open = useWorkbenchStore((s) => s.projectSwitcherOpen);
  const setOpen = useWorkbenchStore((s) => s.setProjectSwitcherOpen);
  const workspaceProfiles = useWorkbenchStore((s) => s.workspaceProfiles);
  const activeWorkspaceProfileId = useWorkbenchStore(
    (s) => s.activeWorkspaceProfileId
  );
  const switchWorkspace = useWorkbenchStore((s) => s.switchWorkspace);
  const openWorkspaceDialog = useWorkbenchStore((s) => s.openWorkspaceDialog);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workspaceProfiles.filter((ws) => {
      if (!q) return true;
      return (
        ws.name.toLowerCase().includes(q) ||
        (ws.rootPath ?? '').toLowerCase().includes(q) ||
        ws.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [workspaceProfiles, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 bg-black/55 backdrop-blur-[1px]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-border-subtle bg-panel shadow-2xl overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-border-subtle px-3.5 py-2.5 bg-elevated">
          <Search className="w-4 h-4 text-accent-primary shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(i + 1, filtered.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && filtered[selectedIdx]) {
                e.preventDefault();
                void switchWorkspace(filtered[selectedIdx].id);
              }
            }}
            placeholder="Quick Switch Project Workspace..."
            className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-border-subtle text-text-muted font-mono">
            Ctrl+Alt+P
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-text-muted">
              No matching workspaces.
            </p>
          ) : (
            filtered.map((ws, idx) => {
              const isActive = ws.id === activeWorkspaceProfileId;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => void switchWorkspace(ws.id)}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  className={`w-full flex items-center justify-between px-3.5 py-2 text-left text-xs transition-colors ${
                    idx === selectedIdx
                      ? 'bg-active text-text-primary'
                      : 'text-text-secondary hover:bg-hover'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FolderGit2
                      className="w-4 h-4 shrink-0"
                      style={{ color: ws.color }}
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-text-primary truncate flex items-center gap-1.5">
                        <span>{ws.name}</span>
                        {ws.isFavorite && (
                          <Star className="w-3 h-3 text-status-warning fill-status-warning shrink-0" />
                        )}
                      </p>
                      <p className="text-[10px] font-mono text-text-muted truncate">
                        {ws.rootPath ?? 'Built-in Demo Workspace'}
                      </p>
                    </div>
                  </div>

                  {isActive && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-status-success/15 text-status-success font-semibold shrink-0 ml-2">
                      Active
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-3.5 py-2 border-t border-border-subtle bg-panel/80 text-xs">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              void openWorkspaceDialog();
            }}
            className="inline-flex items-center gap-1.5 text-accent-primary hover:underline"
          >
            <FolderInput className="w-3.5 h-3.5" />
            <span>Open Local Folder...</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setActiveModule('workspaces');
            }}
            className="text-text-secondary hover:text-text-primary"
          >
            Manage Workspaces
          </button>
        </div>
      </div>
    </div>
  );
};
