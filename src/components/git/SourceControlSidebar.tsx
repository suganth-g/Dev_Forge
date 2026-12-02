import React, { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  FolderGit2,
  GitBranch,
  GitCommit,
  GitGraph,
  Globe,
  Minus,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { GitChange } from '@/types/ide';

const STATUS_BADGE: Record<GitChange['status'], string> = {
  M: 'text-status-warning',
  A: 'text-status-success',
  D: 'text-status-error',
  R: 'text-accent-primary',
  U: 'text-status-success',
};

export const SourceControlSidebar: React.FC = () => {
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);
  const isGitRepo = useWorkbenchStore((s) => s.isGitRepo);
  const gitRepoName = useWorkbenchStore((s) => s.gitRepoName);
  const gitCurrentBranch = useWorkbenchStore((s) => s.gitCurrentBranch);
  const gitAhead = useWorkbenchStore((s) => s.gitAhead);
  const gitBehind = useWorkbenchStore((s) => s.gitBehind);
  const gitLoading = useWorkbenchStore((s) => s.gitLoading);
  const gitBranches = useWorkbenchStore((s) => s.gitBranches);
  const gitChanges = useWorkbenchStore((s) => s.gitChanges);
  const gitRemotes = useWorkbenchStore((s) => s.gitRemotes);
  const gitHistory = useWorkbenchStore((s) => s.gitHistory);
  const gitGraphOpen = useWorkbenchStore((s) => s.gitGraphOpen);
  const commitMessage = useWorkbenchStore((s) => s.commitMessage);

  const openWorkspaceDialog = useWorkbenchStore((s) => s.openWorkspaceDialog);
  const refreshGitState = useWorkbenchStore((s) => s.refreshGitState);
  const initGitRepo = useWorkbenchStore((s) => s.initGitRepo);
  const toggleStageChange = useWorkbenchStore((s) => s.toggleStageChange);
  const stageAllChanges = useWorkbenchStore((s) => s.stageAllChanges);
  const unstageAllChanges = useWorkbenchStore((s) => s.unstageAllChanges);
  const setCommitMessage = useWorkbenchStore((s) => s.setCommitMessage);
  const commitStagedChanges = useWorkbenchStore((s) => s.commitStagedChanges);
  const createGitBranch = useWorkbenchStore((s) => s.createGitBranch);
  const switchBranch = useWorkbenchStore((s) => s.switchBranch);
  const requestDeleteBranch = useWorkbenchStore((s) => s.requestDeleteBranch);
  const addGitRemote = useWorkbenchStore((s) => s.addGitRemote);
  const removeGitRemote = useWorkbenchStore((s) => s.removeGitRemote);
  const fetchGitRemote = useWorkbenchStore((s) => s.fetchGitRemote);
  const pullGitRemote = useWorkbenchStore((s) => s.pullGitRemote);
  const pushGitRemote = useWorkbenchStore((s) => s.pushGitRemote);
  const openFileDiff = useWorkbenchStore((s) => s.openFileDiff);
  const setGitGraphOpen = useWorkbenchStore((s) => s.setGitGraphOpen);
  const selectCommitForDetail = useWorkbenchStore(
    (s) => s.selectCommitForDetail
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [addingRemote, setAddingRemote] = useState(false);
  const [remoteName, setRemoteName] = useState('origin');
  const [remoteUrl, setRemoteUrl] = useState('');

  const staged = gitChanges.filter((c) => c.staged);
  const unstaged = gitChanges.filter((c) => !c.staged);

  return (
    <div className="flex flex-col h-full relative">
      {/* Source Control Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-3 border-b border-border-subtle">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          Source Control
        </span>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setGitGraphOpen(!gitGraphOpen)}
            title="Toggle Git Graph & History"
            className={`p-1 rounded transition-colors ${
              gitGraphOpen
                ? 'bg-active text-accent-primary'
                : 'text-text-secondary hover:text-text-primary hover:bg-hover'
            }`}
          >
            <GitGraph className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void refreshGitState()}
            title="Refresh Git Status"
            className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${gitLoading ? 'animate-spin text-accent-primary' : ''}`}
            />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title="More Git Actions"
              className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {menuOpen && (
              <div
                onMouseLeave={() => setMenuOpen(false)}
                className="absolute right-0 top-7 z-30 w-44 rounded-md border border-border-subtle bg-elevated shadow-xl py-1 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void stageAllChanges();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-hover text-text-primary"
                >
                  Stage All Changes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void unstageAllChanges();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-hover text-text-primary"
                >
                  Unstage All Changes
                </button>
                <div className="my-1 border-t border-border-subtle" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void fetchGitRemote();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-hover text-text-primary"
                >
                  Fetch (origin)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void pullGitRemote();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-hover text-text-primary"
                >
                  Pull (origin)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void pushGitRemote();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-hover text-text-primary"
                >
                  Push (origin)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      {!isRealWorkspace ? (
        <div className="flex-1 p-4 flex flex-col items-center justify-center text-center gap-3">
          <FolderGit2 className="w-8 h-8 text-accent-primary/80" />
          <div>
            <p className="text-xs font-semibold text-text-primary">
              Demo Workspace Active
            </p>
            <p className="text-[11px] text-text-secondary mt-1">
              Open a local folder to inspect real Git status, diffs, branches,
              and commit history.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void openWorkspaceDialog()}
            className="px-3 py-1.5 rounded text-xs font-medium bg-accent-primary text-[#0D1117] hover:opacity-90"
          >
            Open Workspace Folder
          </button>
        </div>
      ) : !isGitRepo ? (
        <div className="flex-1 p-4 flex flex-col items-center justify-center text-center gap-3">
          <FolderGit2 className="w-8 h-8 text-text-muted" />
          <div>
            <p className="text-xs font-semibold text-text-primary">
              Not a Git Repository
            </p>
            <p className="text-[11px] text-text-secondary mt-1">
              The folder <span className="font-mono">{gitRepoName}</span> is not
              initialized with Git yet.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void initGitRepo()}
            className="px-3 py-1.5 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
          >
            Initialize Repository
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {/* Repo & Active Branch */}
          <div className="rounded border border-border-subtle bg-panel p-2.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-text-muted">
              <span className="truncate font-medium">{gitRepoName}</span>
              {(gitAhead > 0 || gitBehind > 0) && (
                <span className="font-mono text-accent-primary">
                  {gitAhead > 0 ? `↑${gitAhead} ` : ''}
                  {gitBehind > 0 ? `↓${gitBehind}` : ''}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-accent-primary shrink-0" />
              <span className="text-xs font-mono text-text-primary truncate">
                {gitCurrentBranch || 'HEAD'}
              </span>
            </div>
          </div>

          {/* Commit Section */}
          <div className="space-y-2">
            <textarea
              rows={2}
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void commitStagedChanges();
                }
              }}
              placeholder="Commit message (Ctrl+Enter to commit)"
              className="w-full rounded border border-border-subtle bg-app px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary resize-none"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void commitStagedChanges()}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90 transition-opacity"
              >
                <GitCommit className="w-3.5 h-3.5" />
                <span>Commit ({staged.length})</span>
              </button>
              <button
                type="button"
                onClick={() => void stageAllChanges()}
                title="Stage All"
                className="px-2 py-1.5 rounded border border-border-subtle bg-panel hover:bg-hover text-text-secondary hover:text-text-primary text-[11px]"
              >
                Stage All
              </button>
            </div>
          </div>

          {/* Staged Changes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Staged Changes ({staged.length})
              </span>
              {staged.length > 0 && (
                <button
                  type="button"
                  onClick={() => void unstageAllChanges()}
                  title="Unstage All"
                  className="p-0.5 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {staged.length === 0 ? (
              <p className="text-[11px] text-text-muted px-1">
                No staged files.
              </p>
            ) : (
              <div className="space-y-0.5">
                {staged.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => void openFileDiff(c.path, true)}
                    className="group flex items-center justify-between px-2 py-1 rounded hover:bg-hover text-xs cursor-pointer"
                    title="Click to view staged diff"
                  >
                    <span className="truncate font-mono text-text-primary">
                      {c.path}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span
                        className={`text-[10px] font-mono font-bold ${STATUS_BADGE[c.status]}`}
                      >
                        {c.status}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleStageChange(c.id);
                        }}
                        title="Unstage"
                        className="opacity-70 group-hover:opacity-100 p-0.5 rounded hover:bg-elevated text-text-secondary"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Unstaged Changes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Changes ({unstaged.length})
              </span>
              {unstaged.length > 0 && (
                <button
                  type="button"
                  onClick={() => void stageAllChanges()}
                  title="Stage All"
                  className="p-0.5 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {unstaged.length === 0 ? (
              <p className="text-[11px] text-text-muted px-1">
                Working tree clean.
              </p>
            ) : (
              <div className="space-y-0.5">
                {unstaged.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => void openFileDiff(c.path, false)}
                    className="group flex items-center justify-between px-2 py-1 rounded hover:bg-hover text-xs cursor-pointer"
                    title="Click to view diff"
                  >
                    <span className="truncate font-mono text-text-secondary group-hover:text-text-primary">
                      {c.path}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span
                        className={`text-[10px] font-mono font-bold ${STATUS_BADGE[c.status]}`}
                      >
                        {c.status}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleStageChange(c.id);
                        }}
                        title="Stage"
                        className="opacity-70 group-hover:opacity-100 p-0.5 rounded hover:bg-elevated text-text-secondary"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Branches */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Branches ({gitBranches.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setCreatingBranch((v) => !v);
                  setNewBranchName('');
                }}
                title="Create Branch"
                className="p-0.5 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {creatingBranch && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (newBranchName.trim()) {
                    await createGitBranch(newBranchName);
                  }
                  setCreatingBranch(false);
                  setNewBranchName('');
                }}
                className="mb-2"
              >
                <input
                  autoFocus
                  type="text"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setCreatingBranch(false);
                  }}
                  placeholder="feature/branch-name"
                  className="w-full px-2 py-1 text-xs rounded border border-accent-primary bg-app text-text-primary font-mono focus:outline-none"
                />
              </form>
            )}

            <div className="space-y-0.5">
              {gitBranches.map((branch) => (
                <div
                  key={branch.name}
                  onClick={() => {
                    if (!branch.isCurrent) void switchBranch(branch.name);
                  }}
                  className={`group flex items-center justify-between px-2 py-1.5 rounded text-xs cursor-pointer transition-colors ${
                    branch.isCurrent
                      ? 'bg-active text-text-primary'
                      : 'text-text-secondary hover:bg-hover hover:text-text-primary'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate font-mono">
                    <GitBranch className="w-3 h-3 shrink-0" />
                    <span className="truncate">{branch.name}</span>
                  </span>
                  {branch.isCurrent ? (
                    <Check className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        requestDeleteBranch(branch.name);
                      }}
                      title="Delete Branch"
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-elevated hover:text-status-error"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Remotes */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Remotes ({gitRemotes.length})
              </span>
              <button
                type="button"
                onClick={() => setAddingRemote((v) => !v)}
                title="Add Remote"
                className="p-0.5 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {addingRemote && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (remoteName.trim() && remoteUrl.trim()) {
                    await addGitRemote(remoteName, remoteUrl);
                    setAddingRemote(false);
                    setRemoteUrl('');
                  }
                }}
                className="mb-2 space-y-1.5 p-2 rounded border border-border-subtle bg-panel"
              >
                <input
                  type="text"
                  value={remoteName}
                  onChange={(e) => setRemoteName(e.target.value)}
                  placeholder="origin"
                  className="w-full px-2 py-1 text-xs rounded border border-border-subtle bg-app text-text-primary font-mono focus:outline-none focus:border-accent-primary"
                />
                <input
                  type="text"
                  value={remoteUrl}
                  onChange={(e) => setRemoteUrl(e.target.value)}
                  placeholder="https://... or local path"
                  className="w-full px-2 py-1 text-xs rounded border border-border-subtle bg-app text-text-primary font-mono focus:outline-none focus:border-accent-primary"
                />
                <button
                  type="submit"
                  className="w-full py-1 rounded text-[11px] font-medium bg-accent-primary text-[#0D1117]"
                >
                  Save Remote
                </button>
              </form>
            )}

            {gitRemotes.length === 0 ? (
              <p className="text-[11px] text-text-muted px-1">
                No remotes configured.
              </p>
            ) : (
              <div className="space-y-1.5">
                {gitRemotes.map((rem) => (
                  <div
                    key={rem.name}
                    className="p-2 rounded border border-border-subtle bg-panel/60 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-mono text-text-primary truncate">
                        <Globe className="w-3 h-3 text-accent-primary shrink-0" />
                        <span>{rem.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void removeGitRemote(rem.name)}
                        title="Remove Remote"
                        className="p-0.5 rounded text-text-muted hover:text-status-error"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-[10px] font-mono text-text-muted truncate">
                      {rem.url}
                    </p>
                    <div className="flex items-center gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => void fetchGitRemote(rem.name)}
                        className="flex-1 py-1 rounded text-[10px] bg-app border border-border-subtle hover:bg-hover text-text-secondary hover:text-text-primary"
                      >
                        Fetch
                      </button>
                      <button
                        type="button"
                        onClick={() => void pullGitRemote(rem.name)}
                        className="flex-1 py-1 rounded text-[10px] bg-app border border-border-subtle hover:bg-hover text-text-secondary hover:text-text-primary inline-flex items-center justify-center gap-1"
                      >
                        <ArrowDownToLine className="w-2.5 h-2.5" />
                        Pull
                      </button>
                      <button
                        type="button"
                        onClick={() => void pushGitRemote(rem.name)}
                        className="flex-1 py-1 rounded text-[10px] bg-app border border-border-subtle hover:bg-hover text-text-secondary hover:text-text-primary inline-flex items-center justify-center gap-1"
                      >
                        <ArrowUpFromLine className="w-2.5 h-2.5" />
                        Push
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Commits */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Commits ({gitHistory.length})
              </span>
              <button
                type="button"
                onClick={() => setGitGraphOpen(true)}
                className="text-[10px] text-accent-primary hover:underline"
              >
                Open Graph
              </button>
            </div>
            <div className="space-y-1">
              {gitHistory.slice(0, 8).map((c) => (
                <button
                  key={c.hash}
                  type="button"
                  onClick={() => {
                    setGitGraphOpen(true);
                    void selectCommitForDetail(c.hash);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded hover:bg-hover transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-text-primary truncate">
                      {c.message}
                    </span>
                    <span className="text-[10px] font-mono text-accent-primary shrink-0">
                      {c.shortHash}
                    </span>
                  </div>
                  <p className="text-[10px] text-text-muted truncate">
                    {c.author} · {c.date}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
