import React from 'react';
import {
  Command,
  FileCode2,
  FilePlus,
  FolderInput,
  GitBranch,
  Globe,
  History,
  TerminalSquare,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

const SHORTCUT_HINTS = [
  { label: 'Quick Open File', keys: 'Ctrl + P' },
  { label: 'Command Palette', keys: 'Ctrl + K' },
  { label: 'Integrated Terminal', keys: 'Ctrl + `' },
  { label: 'Source Control', keys: 'Ctrl + Shift + G' },
  { label: 'Save Active File', keys: 'Ctrl + S' },
];

export const WelcomePage: React.FC = () => {
  const userName = useWorkbenchStore((s) => s.userName);
  const workspaceName = useWorkbenchStore((s) => s.workspaceName);
  const workspaceRoot = useWorkbenchStore((s) => s.workspaceRoot);
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);

  const openWorkspaceDialog = useWorkbenchStore((s) => s.openWorkspaceDialog);
  const triggerNewFileInExplorer = useWorkbenchStore(
    (s) => s.triggerNewFileInExplorer
  );
  const setActiveBottomTab = useWorkbenchStore((s) => s.setActiveBottomTab);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);
  const setCommandPaletteOpen = useWorkbenchStore(
    (s) => s.setCommandPaletteOpen
  );
  const setShowWelcomePage = useWorkbenchStore((s) => s.setShowWelcomePage);
  const openFile = useWorkbenchStore((s) => s.openFile);

  const lastSavedWorkspace = localStorage.getItem('devforge.lastWorkspaceRoot');

  return (
    <div className="flex-1 overflow-y-auto bg-editor p-6 md:p-10">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Hero Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-border-subtle">
          <img
            src="./devx-logo.jpg"
            alt="DevX tool"
            className="w-24 h-16 rounded-lg object-cover border border-border-subtle shadow-lg shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-text-primary tracking-tight">
              Welcome to DevX tool, {userName}
            </h1>
            <p className="text-xs text-text-secondary mt-1">
              CODE • BUILD • TEST • SHIP — All-in-one desktop developer workbench
            </p>
          </div>
        </div>

        {/* Two-column Actions & Shortcuts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Start Section */}
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Start
            </h2>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void openWorkspaceDialog()}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <FolderInput className="w-4 h-4 text-accent-primary shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Open Workspace Folder...
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Browse a local project folder on your machine
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowWelcomePage(false);
                  triggerNewFileInExplorer();
                }}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <FilePlus className="w-4 h-4 text-status-success shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    New File
                  </p>
                  <p className="text-[11px] text-text-muted font-mono">
                    Ctrl + Shift + N
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowWelcomePage(false);
                  setActiveBottomTab('terminal');
                }}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <TerminalSquare className="w-4 h-4 text-accent-primary shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Open Integrated Terminal
                  </p>
                  <p className="text-[11px] text-text-muted">
                    PowerShell & Command Prompt sessions
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowWelcomePage(false);
                  setActiveModule('git');
                }}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <GitBranch className="w-4 h-4 text-accent-secondary shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Source Control & Git Graph
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Stage, commit, branch, and view diffs
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowWelcomePage(false);
                  setActiveModule('api');
                }}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <Globe className="w-4 h-4 text-status-warning shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    API Studio
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Inspect endpoints & request payloads
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Recent & Shortcuts */}
          <div className="space-y-6">
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Active Workspace
              </h2>
              <div className="p-3.5 rounded-md border border-border-subtle bg-panel space-y-2.5">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-accent-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-text-primary truncate">
                      {workspaceName}
                    </p>
                    <p className="text-[11px] text-text-muted font-mono truncate">
                      {isRealWorkspace && workspaceRoot
                        ? workspaceRoot
                        : lastSavedWorkspace || 'Built-in Demo Workspace'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowWelcomePage(false);
                      if (!isRealWorkspace) {
                        void openFile('file-router');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-accent-primary text-[#0D1117] hover:opacity-90"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Open Editor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommandPaletteOpen(true, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border border-border-subtle bg-app text-text-secondary hover:text-text-primary hover:bg-hover"
                  >
                    <Command className="w-3.5 h-3.5" />
                    <span>Quick Open</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Keyboard Shortcuts
              </h2>
              <div className="rounded-md border border-border-subtle bg-panel divide-y divide-border-subtle">
                {SHORTCUT_HINTS.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="text-text-secondary">{item.label}</span>
                    <kbd className="px-1.5 py-0.5 rounded border border-border-subtle bg-app font-mono text-[10px] text-text-primary">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
