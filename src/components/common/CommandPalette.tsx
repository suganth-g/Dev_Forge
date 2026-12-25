import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  Bell,
  Blocks,
  Clock,
  FileCode2,
  FolderGit2,
  FolderInput,
  GitBranch,
  Globe,
  Palette,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Plug,
  Search,
  Settings,
  Sparkles,
  Terminal,
  Wand2,
  Workflow,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { getRelativeDisplayPath } from '@/services/languageSupport';
import { FileNode } from '@/types/ide';

interface PaletteAction {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  icon: React.ReactNode;
  run: () => void;
}

function flattenFiles(nodes: FileNode[]): FileNode[] {
  const result: FileNode[] = [];
  for (const node of nodes) {
    if (node.type === 'file') {
      result.push(node);
    } else if (node.children) {
      result.push(...flattenFiles(node.children));
    }
  }
  return result;
}

export const CommandPalette: React.FC = () => {
  const open = useWorkbenchStore((s) => s.commandPaletteOpen);
  const quickOpenMode = useWorkbenchStore((s) => s.quickOpenMode);
  const setOpen = useWorkbenchStore((s) => s.setCommandPaletteOpen);
  const fileTree = useWorkbenchStore((s) => s.fileTree);
  const workspaceRoot = useWorkbenchStore((s) => s.workspaceRoot);
  const recentFiles = useWorkbenchStore((s) => s.recentFiles);
  const workspaceProfiles = useWorkbenchStore((s) => s.workspaceProfiles);
  const activeWorkspaceProfileId = useWorkbenchStore(
    (s) => s.activeWorkspaceProfileId
  );

  const openFile = useWorkbenchStore((s) => s.openFile);
  const openFileAtLocation = useWorkbenchStore((s) => s.openFileAtLocation);
  const openWorkspaceDialog = useWorkbenchStore((s) => s.openWorkspaceDialog);
  const switchWorkspace = useWorkbenchStore((s) => s.switchWorkspace);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);
  const toggleSidebar = useWorkbenchStore((s) => s.toggleSidebar);
  const toggleBottomPanel = useWorkbenchStore((s) => s.toggleBottomPanel);
  const toggleRightPanel = useWorkbenchStore((s) => s.toggleRightPanel);
  const toggleSplitEditor = useWorkbenchStore((s) => s.toggleSplitEditor);
  const setTheme = useWorkbenchStore((s) => s.setTheme);
  const setProjectSwitcherOpen = useWorkbenchStore(
    (s) => s.setProjectSwitcherOpen
  );
  const setNotificationCenterOpen = useWorkbenchStore(
    (s) => s.setNotificationCenterOpen
  );
  const triggerAdvancedSearch = useWorkbenchStore(
    (s) => s.triggerAdvancedSearch
  );
  const formatActiveDocument = useWorkbenchStore(
    (s) => s.formatActiveDocument
  );
  const runWorkspaceBackup = useWorkbenchStore((s) => s.runWorkspaceBackup);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open, quickOpenMode]);

  const actions: PaletteAction[] = useMemo(() => {
    const recentActions: PaletteAction[] = recentFiles.slice(0, 6).map((rf) => ({
      id: `recent-${rf.workspaceId}-${rf.path}`,
      label: `${rf.name} — ${rf.path}`,
      category: 'Recent',
      icon: <Clock className="w-3.5 h-3.5 text-accent-secondary" />,
      run: () => void openFileAtLocation(rf.path),
    }));

    const files = flattenFiles(fileTree).map((f) => ({
      id: `open-${f.id}`,
      label: getRelativeDisplayPath(f.path, workspaceRoot),
      category: 'File',
      icon: <FileCode2 className="w-3.5 h-3.5 text-accent-primary" />,
      run: () => void openFile(f.id),
    }));

    if (quickOpenMode) {
      return [...recentActions, ...files];
    }

    const workspaceSwitchActions: PaletteAction[] = workspaceProfiles
      .filter((ws) => ws.id !== activeWorkspaceProfileId)
      .slice(0, 5)
      .map((ws) => ({
        id: `ws-${ws.id}`,
        label: `Switch Workspace: ${ws.name}`,
        category: 'Workspace',
        icon: <FolderGit2 className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => void switchWorkspace(ws.id),
      }));

    const commands: PaletteAction[] = [
      {
        id: 'open-workspace',
        label: 'File: Open Workspace Folder...',
        category: 'Workspace',
        icon: <FolderInput className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => void openWorkspaceDialog(),
      },
      {
        id: 'quick-project-switcher',
        label: 'Workspace: Quick Switch Project...',
        category: 'Workspace',
        shortcut: 'Ctrl+Alt+P',
        icon: <FolderGit2 className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => setProjectSwitcherOpen(true),
      },
      {
        id: 'run-backup-now',
        label: 'Workspace: Run Project Backup Now',
        category: 'Backup',
        icon: <Archive className="w-3.5 h-3.5 text-status-success" />,
        run: () => void runWorkspaceBackup(),
      },
      {
        id: 'mod-integrations',
        label: 'Ecosystem: Open Integration Center',
        category: 'Navigation',
        shortcut: 'Ctrl+Shift+I',
        icon: <Plug className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => setActiveModule('integrations'),
      },
      {
        id: 'mod-marketplace',
        label: 'Ecosystem: Open Extension Marketplace',
        category: 'Navigation',
        shortcut: 'Ctrl+Shift+M',
        icon: <Blocks className="w-3.5 h-3.5 text-accent-secondary" />,
        run: () => setActiveModule('marketplace'),
      },
      {
        id: 'mod-workspaces',
        label: 'Ecosystem: Open Workspaces & Backups',
        category: 'Navigation',
        icon: <FolderGit2 className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => setActiveModule('workspaces'),
      },
      {
        id: 'mod-timeline',
        label: 'Productivity: Open Activity Timeline',
        category: 'Navigation',
        shortcut: 'Ctrl+Alt+T',
        icon: <Activity className="w-3.5 h-3.5 text-status-success" />,
        run: () => setActiveModule('timeline'),
      },
      {
        id: 'mod-automation',
        label: 'Automation: Open Workflow Dashboard',
        category: 'Automation',
        shortcut: 'Ctrl+Alt+A',
        icon: <Workflow className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => {
          useWorkbenchStore.getState().setAutomationSection('dashboard');
          setActiveModule('automation');
        },
      },
      {
        id: 'mod-automation-builder',
        label: 'Automation: Open Visual Workflow Builder',
        category: 'Automation',
        icon: <Workflow className="w-3.5 h-3.5 text-accent-secondary" />,
        run: () => {
          useWorkbenchStore.getState().setAutomationSection('builder');
          setActiveModule('automation');
        },
      },
      {
        id: 'mod-automation-monitor',
        label: 'Automation: Open Execution Monitor',
        category: 'Automation',
        icon: <Activity className="w-3.5 h-3.5 text-status-success" />,
        run: () => {
          useWorkbenchStore.getState().setAutomationSection('monitor');
          setActiveModule('automation');
        },
      },
      {
        id: 'mod-automation-schedules',
        label: 'Automation: Manage Workflow Schedules',
        category: 'Automation',
        icon: <Clock className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => {
          useWorkbenchStore.getState().setAutomationSection('schedules');
          setActiveModule('automation');
        },
      },
      {
        id: 'toggle-notifications',
        label: 'Productivity: Open Notification Center',
        category: 'Navigation',
        shortcut: 'Ctrl+Alt+N',
        icon: <Bell className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => setNotificationCenterOpen(true),
      },
      {
        id: 'advanced-search',
        label: 'Search: Advanced Workspace Search',
        category: 'Search',
        shortcut: 'Ctrl+Shift+F',
        icon: <Search className="w-3.5 h-3.5 text-accent-primary" />,
        run: triggerAdvancedSearch,
      },
      {
        id: 'format-document',
        label: 'Editor: Format Active Document (Prettier)',
        category: 'Editor',
        shortcut: 'Alt+Shift+F',
        icon: <Wand2 className="w-3.5 h-3.5 text-accent-secondary" />,
        run: () => {
          formatActiveDocument();
        },
      },
      {
        id: 'mod-explorer',
        label: 'View: Show Explorer',
        category: 'Navigation',
        icon: <Search className="w-3.5 h-3.5 text-text-secondary" />,
        run: () => setActiveModule('explorer'),
      },
      {
        id: 'mod-git',
        label: 'View: Show Source Control',
        category: 'Navigation',
        shortcut: 'Ctrl+Shift+G',
        icon: <GitBranch className="w-3.5 h-3.5 text-status-success" />,
        run: () => setActiveModule('git'),
      },
      {
        id: 'mod-api',
        label: 'View: Open API & Webhook Studio',
        category: 'Navigation',
        shortcut: 'Ctrl+Shift+A',
        icon: <Globe className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => setActiveModule('api'),
      },
      {
        id: 'mod-settings',
        label: 'Preferences: Open Settings',
        category: 'Navigation',
        shortcut: 'Ctrl+,',
        icon: <Settings className="w-3.5 h-3.5 text-text-secondary" />,
        run: () => setActiveModule('settings'),
      },
      {
        id: 'toggle-sidebar',
        label: 'Layout: Toggle Left Sidebar',
        category: 'Layout',
        shortcut: 'Ctrl+B',
        icon: <PanelLeft className="w-3.5 h-3.5 text-text-secondary" />,
        run: toggleSidebar,
      },
      {
        id: 'toggle-bottom',
        label: 'Layout: Toggle Bottom Panel',
        category: 'Layout',
        shortcut: 'Ctrl+J',
        icon: <PanelBottom className="w-3.5 h-3.5 text-text-secondary" />,
        run: toggleBottomPanel,
      },
      {
        id: 'toggle-right',
        label: 'Layout: Toggle AI Assistant Panel',
        category: 'Layout',
        icon: <Sparkles className="w-3.5 h-3.5 text-accent-secondary" />,
        run: toggleRightPanel,
      },
      {
        id: 'toggle-split',
        label: 'Editor: Toggle Split Editor',
        category: 'Editor',
        icon: <PanelRight className="w-3.5 h-3.5 text-text-secondary" />,
        run: toggleSplitEditor,
      },
      {
        id: 'theme-dark',
        label: 'Theme: DevX tool Dark (Default)',
        category: 'Theme',
        icon: <Palette className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => setTheme('dark'),
      },
      {
        id: 'theme-midnight',
        label: 'Theme: Midnight Slate',
        category: 'Theme',
        icon: <Palette className="w-3.5 h-3.5 text-accent-secondary" />,
        run: () => setTheme('midnight'),
      },
      {
        id: 'theme-light',
        label: 'Theme: Studio Light',
        category: 'Theme',
        icon: <Palette className="w-3.5 h-3.5 text-status-warning" />,
        run: () => setTheme('light'),
      },
      {
        id: 'focus-terminal',
        label: 'Terminal: Focus Integrated Terminal',
        category: 'Terminal',
        shortcut: 'Ctrl+`',
        icon: <Terminal className="w-3.5 h-3.5 text-text-secondary" />,
        run: () => useWorkbenchStore.getState().setActiveBottomTab('terminal'),
      },
    ];

    return [...commands, ...workspaceSwitchActions, ...recentActions, ...files];
  }, [
    fileTree,
    workspaceRoot,
    recentFiles,
    workspaceProfiles,
    activeWorkspaceProfileId,
    quickOpenMode,
    openFile,
    openFileAtLocation,
    openWorkspaceDialog,
    switchWorkspace,
    setActiveModule,
    toggleSidebar,
    toggleBottomPanel,
    toggleRightPanel,
    toggleSplitEditor,
    setTheme,
    setProjectSwitcherOpen,
    setNotificationCenterOpen,
    triggerAdvancedSearch,
    formatActiveDocument,
    runWorkspaceBackup,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 16);
    return actions
      .filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [actions, query]);

  if (!open) return null;

  const execute = (action: PaletteAction) => {
    setOpen(false);
    action.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 bg-black/55 backdrop-blur-[1px]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-lg border border-border-subtle bg-panel shadow-2xl overflow-hidden"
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
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && filtered[selectedIndex]) {
                e.preventDefault();
                execute(filtered[selectedIndex]);
              }
            }}
            placeholder={
              quickOpenMode
                ? 'Quick Open: Type a recent or workspace file name...'
                : 'Type a command, workspace, or file...'
            }
            className="w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-border-subtle text-text-muted font-mono">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-text-secondary">
              No matching {quickOpenMode ? 'files' : 'commands or files'} found.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => execute(item)}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-left text-xs transition-colors ${
                  idx === selectedIndex
                    ? 'bg-active text-text-primary'
                    : 'text-text-secondary hover:bg-hover'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  <span className="truncate font-medium text-text-primary font-mono">
                    {item.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-3">
                  <span className="text-[10px] text-text-muted uppercase tracking-wider">
                    {item.category}
                  </span>
                  {item.shortcut && (
                    <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-border-subtle bg-app text-text-secondary font-mono">
                      {item.shortcut}
                    </kbd>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
