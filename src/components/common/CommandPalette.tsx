import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileCode2,
  FolderInput,
  GitBranch,
  Globe,
  Palette,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Search,
  Settings,
  Sparkles,
  Terminal,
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
  const openFile = useWorkbenchStore((s) => s.openFile);
  const openWorkspaceDialog = useWorkbenchStore((s) => s.openWorkspaceDialog);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);
  const toggleSidebar = useWorkbenchStore((s) => s.toggleSidebar);
  const toggleBottomPanel = useWorkbenchStore((s) => s.toggleBottomPanel);
  const toggleRightPanel = useWorkbenchStore((s) => s.toggleRightPanel);
  const toggleSplitEditor = useWorkbenchStore((s) => s.toggleSplitEditor);
  const setTheme = useWorkbenchStore((s) => s.setTheme);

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
    const files = flattenFiles(fileTree).map((f) => ({
      id: `open-${f.id}`,
      label: getRelativeDisplayPath(f.path, workspaceRoot),
      category: 'File',
      icon: <FileCode2 className="w-3.5 h-3.5 text-accent-primary" />,
      run: () => void openFile(f.id),
    }));

    if (quickOpenMode) {
      return files;
    }

    const commands: PaletteAction[] = [
      {
        id: 'open-workspace',
        label: 'File: Open Workspace Folder...',
        category: 'Workspace',
        icon: <FolderInput className="w-3.5 h-3.5 text-accent-primary" />,
        run: () => void openWorkspaceDialog(),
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
        icon: <GitBranch className="w-3.5 h-3.5 text-status-success" />,
        run: () => setActiveModule('git'),
      },
      {
        id: 'mod-api',
        label: 'View: Open API Studio',
        category: 'Navigation',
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
        label: 'Terminal: Focus Terminal Preview',
        category: 'Terminal',
        icon: <Terminal className="w-3.5 h-3.5 text-text-secondary" />,
        run: () => useWorkbenchStore.getState().setActiveBottomTab('terminal'),
      },
    ];

    return [...commands, ...files];
  }, [
    fileTree,
    workspaceRoot,
    quickOpenMode,
    openFile,
    openWorkspaceDialog,
    setActiveModule,
    toggleSidebar,
    toggleBottomPanel,
    toggleRightPanel,
    toggleSplitEditor,
    setTheme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 14);
    return actions
      .filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [actions, query]);

  if (!open) return null;

  const execute = (action: PaletteAction) => {
    action.run();
    setOpen(false);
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
                ? 'Quick Open: Type a file name...'
                : 'Type a command or search files...'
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
