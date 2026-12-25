import React from 'react';
import {
  Activity,
  Blocks,
  Command,
  FileCode2,
  FilePlus,
  FolderInput,
  FolderKanban,
  GitBranch,
  Globe,
  History,
  Plug,
  TerminalSquare,
  Workflow,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

const SHORTCUT_HINTS = [
  { label: 'Quick Open File', keys: 'Ctrl + P' },
  { label: 'Command Palette', keys: 'Ctrl + K' },
  { label: 'Quick Project Switcher', keys: 'Ctrl + Alt + P' },
  { label: 'Integration Center', keys: 'Ctrl + Shift + I' },
  { label: 'Extension Marketplace', keys: 'Ctrl + Shift + M' },
  { label: 'Integrated Terminal', keys: 'Ctrl + `' },
  { label: 'Source Control', keys: 'Ctrl + Shift + G' },
  { label: 'Save Active File', keys: 'Ctrl + S' },
];

export const WelcomePage: React.FC = () => {
  const userName = useWorkbenchStore((s) => s.userName);
  const workspaceName = useWorkbenchStore((s) => s.workspaceName);
  const workspaceRoot = useWorkbenchStore((s) => s.workspaceRoot);
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);
  const workspaceProfiles = useWorkbenchStore((s) => s.workspaceProfiles);
  const recentFiles = useWorkbenchStore((s) => s.recentFiles);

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
  const openFileAtLocation = useWorkbenchStore((s) => s.openFileAtLocation);
  const switchWorkspace = useWorkbenchStore((s) => s.switchWorkspace);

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
              Start &amp; Ecosystem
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
                  setActiveModule('integrations');
                }}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <Plug className="w-4 h-4 text-accent-primary shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Integration Center
                  </p>
                  <p className="text-[11px] text-text-muted">
                    GitHub, GitLab, Bitbucket, VS Code &amp; External APIs
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowWelcomePage(false);
                  setActiveModule('marketplace');
                }}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <Blocks className="w-4 h-4 text-accent-secondary shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Extension Marketplace
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Install, enable, manage permissions &amp; version updates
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
                    API &amp; Webhook Studio
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Execute HTTP requests, endpoint registry &amp; webhook logs
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowWelcomePage(false);
                  setActiveModule('workspaces');
                }}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <FolderKanban className="w-4 h-4 text-accent-primary shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Workspaces &amp; Project Backups
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Multi-project switching, configuration &amp; snapshots
                  </p>
                </div>
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowWelcomePage(false);
                    setActiveBottomTab('terminal');
                  }}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-md border border-border-subtle bg-panel hover:bg-elevated text-xs text-text-primary"
                >
                  <TerminalSquare className="w-3.5 h-3.5 text-accent-primary" />
                  <span>Terminal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowWelcomePage(false);
                    setActiveModule('git');
                  }}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-md border border-border-subtle bg-panel hover:bg-elevated text-xs text-text-primary"
                >
                  <GitBranch className="w-3.5 h-3.5 text-accent-secondary" />
                  <span>Git</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowWelcomePage(false);
                    setActiveModule('timeline');
                  }}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-md border border-border-subtle bg-panel hover:bg-elevated text-xs text-text-primary"
                >
                  <Activity className="w-3.5 h-3.5 text-status-success" />
                  <span>Timeline</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowWelcomePage(false);
                  setActiveModule('automation');
                }}
                className="w-full flex items-center gap-3 p-3 rounded-md border border-border-subtle bg-panel hover:border-accent-primary/50 hover:bg-elevated text-left transition-colors"
              >
                <Workflow className="w-4 h-4 text-accent-secondary shrink-0" />
                <div>
                  <p className="text-xs font-medium text-text-primary">
                    Automation &amp; Workflow Engine
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Visual workflow builder, triggers, schedules &amp; monitoring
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

            {workspaceProfiles.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Recent Workspaces
                </h2>
                <div className="rounded-md border border-border-subtle bg-panel divide-y divide-border-subtle">
                  {workspaceProfiles.slice(0, 4).map((ws) => (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => void switchWorkspace(ws.id)}
                      className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-hover"
                    >
                      <span className="font-medium text-text-primary truncate">
                        {ws.name}
                      </span>
                      <span className="text-[10px] font-mono text-text-muted truncate max-w-[180px] ml-2">
                        {ws.rootPath ?? 'Demo'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {recentFiles.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  Recent Files
                </h2>
                <div className="rounded-md border border-border-subtle bg-panel divide-y divide-border-subtle">
                  {recentFiles.slice(0, 4).map((rf) => (
                    <button
                      key={`${rf.workspaceId}-${rf.path}`}
                      type="button"
                      onClick={() => void openFileAtLocation(rf.path)}
                      className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-hover"
                    >
                      <span className="font-mono text-text-primary truncate">
                        {rf.name}
                      </span>
                      <span className="text-[10px] font-mono text-text-muted truncate max-w-[180px] ml-2">
                        {rf.workspaceName}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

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
