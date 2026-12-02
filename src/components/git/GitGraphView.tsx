import React from 'react';
import {
  GitBranch,
  GitCommitHorizontal,
  GitGraph,
  GitMerge,
  User,
  X,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const GitGraphView: React.FC = () => {
  const gitHistory = useWorkbenchStore((s) => s.gitHistory);
  const selectedCommitDetail = useWorkbenchStore((s) => s.selectedCommitDetail);
  const setGitGraphOpen = useWorkbenchStore((s) => s.setGitGraphOpen);
  const selectCommitForDetail = useWorkbenchStore(
    (s) => s.selectCommitForDetail
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-app">
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-4 border-b border-border-subtle bg-panel">
        <div className="flex items-center gap-2">
          <GitGraph className="w-4 h-4 text-accent-primary" />
          <span className="text-xs font-semibold text-text-primary">
            Git Commit History & Graph
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-elevated text-text-muted">
            {gitHistory.length} commits
          </span>
        </div>

        <button
          type="button"
          onClick={() => setGitGraphOpen(false)}
          title="Close Git Graph"
          className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Split Graph Timeline & Commit Detail */}
      <div className="flex-1 min-h-0 flex divide-x divide-border-subtle">
        {/* Timeline */}
        <div className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {gitHistory.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-text-muted">
              No commits found in this repository yet.
            </div>
          ) : (
            gitHistory.map((commit, idx) => {
              const isMerge = commit.parents.length > 1;
              const isSelected = selectedCommitDetail?.hash === commit.hash;
              const hasNext = idx < gitHistory.length - 1;

              return (
                <button
                  key={commit.hash}
                  type="button"
                  onClick={() => void selectCommitForDetail(commit.hash)}
                  className={`w-full flex items-stretch gap-3 px-3 py-2 rounded text-left transition-colors ${
                    isSelected
                      ? 'bg-active'
                      : 'hover:bg-hover'
                  }`}
                >
                  {/* Visual Graph Node & Connector */}
                  <div className="w-6 shrink-0 flex flex-col items-center">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                        isMerge
                          ? 'bg-accent-secondary/20 border-accent-secondary text-accent-secondary'
                          : 'bg-accent-primary/15 border-accent-primary text-accent-primary'
                      }`}
                    >
                      {isMerge ? (
                        <GitMerge className="w-3 h-3" />
                      ) : (
                        <GitCommitHorizontal className="w-3 h-3" />
                      )}
                    </div>
                    {hasNext && (
                      <div className="w-0.5 flex-1 min-h-[12px] bg-border-subtle mt-0.5" />
                    )}
                  </div>

                  {/* Commit Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-medium text-text-primary truncate">
                        {commit.message}
                      </span>
                      {commit.refs.map((ref) => (
                        <span
                          key={ref}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-panel border border-border-subtle text-accent-primary"
                        >
                          <GitBranch className="w-2.5 h-2.5" />
                          {ref}
                        </span>
                      ))}
                    </div>

                    <div className="mt-1 flex items-center gap-3 text-[11px] text-text-muted font-mono">
                      <span className="text-accent-secondary">
                        {commit.shortHash}
                      </span>
                      <span className="flex items-center gap-1 font-sans">
                        <User className="w-3 h-3" />
                        {commit.author}
                      </span>
                      <span>{commit.date}</span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Commit Detail Panel */}
        {selectedCommitDetail && (
          <aside className="w-80 shrink-0 overflow-y-auto p-4 bg-sidebar space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono text-accent-primary">
                  {selectedCommitDetail.hash.slice(0, 12)}
                </span>
                <h3 className="text-xs font-semibold text-text-primary mt-0.5">
                  {selectedCommitDetail.message}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void selectCommitForDetail(null)}
                className="p-0.5 rounded text-text-muted hover:text-text-primary"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="text-[11px] text-text-secondary space-y-1 border-y border-border-subtle py-2.5">
              <p>
                <span className="text-text-muted">Author:</span>{' '}
                {selectedCommitDetail.author}
              </p>
              <p>
                <span className="text-text-muted">Date:</span>{' '}
                <span className="font-mono">{selectedCommitDetail.date}</span>
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-2">
                Changed Files ({selectedCommitDetail.files.length})
              </p>
              <div className="space-y-1">
                {selectedCommitDetail.files.map((line, i) => (
                  <p
                    key={`${line}-${i}`}
                    className="text-[11px] font-mono text-text-primary bg-panel px-2 py-1 rounded border border-border-subtle truncate"
                  >
                    {line}
                  </p>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
