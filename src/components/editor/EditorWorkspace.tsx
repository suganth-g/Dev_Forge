import React, { useCallback, useEffect } from 'react';
import Editor, { loader, OnMount } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import {
  ChevronRight,
  Columns2,
  FileCode2,
  Map,
  Save,
  Star,
  Wand2,
  WrapText,
  X,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { WelcomePage } from '@/components/common/WelcomePage';
import { getRelativeDisplayPath } from '@/services/languageSupport';
import { EditorTab } from '@/types/ide';
loader.config({ monaco });
function registerDevForgeThemes(monacoInstance: typeof monaco): void {
  monacoInstance.editor.defineTheme('devforge-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6E7681', fontStyle: 'italic' },
      { token: 'keyword', foreground: '8B5CF6' },
      { token: 'string', foreground: '3FB950' },
      { token: 'number', foreground: '38BDF8' },
      { token: 'type', foreground: '38BDF8' },
    ],
    colors: {
      'editor.background': '#0066ffff',
      'editor.foreground': '#E6EDF3',
      'editorLineNumber.foreground': '#484F58',
      'editorLineNumber.activeForeground': '#E6EDF3',
      'editor.lineHighlightBackground': '#161B22',
      'editor.selectionBackground': '#38BDF833',
      'editorCursor.foreground': '#38BDF8',
      'editorIndentGuide.background1': '#21262D',
      'editorWidget.background': '#161B22',
      'editorWidget.border': '#30363D',
    },
  });
  monacoInstance.editor.defineTheme('devforge-midnight', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#090D16',
      'editor.foreground': '#F1F5F9',
      'editor.lineHighlightBackground': '#121A2B',
      'editorCursor.foreground': '#A78BFA',
    },
  });
}

interface SingleEditorPaneProps {
  tab: EditorTab;
  isSecondary?: boolean;
}

const SingleEditorPane: React.FC<SingleEditorPaneProps> = ({
  tab,
  isSecondary = false,
}) => {
  const workspaceRoot = useWorkbenchStore((s) => s.workspaceRoot);
  const fileContents = useWorkbenchStore((s) => s.fileContents);
  const updateFileContent = useWorkbenchStore((s) => s.updateFileContent);
  const setCursorPosition = useWorkbenchStore((s) => s.setCursorPosition);
  const theme = useWorkbenchStore((s) => s.theme);
  const editorFontSize = useWorkbenchStore((s) => s.editorFontSize);
  const editorMinimap = useWorkbenchStore((s) => s.editorMinimap);
  const editorWordWrap = useWorkbenchStore((s) => s.editorWordWrap);
  const editorTabSize = useWorkbenchStore((s) => s.editorTabSize);

  const handleMount: OnMount = useCallback(
    (editor, monacoInstance) => {
      registerDevForgeThemes(monacoInstance);
      const monacoTheme =
        theme === 'light'
          ? 'vs'
          : theme === 'midnight'
            ? 'devforge-midnight'
            : 'devforge-dark';
      monacoInstance.editor.setTheme(monacoTheme);

      if (!isSecondary) {
        editor.onDidChangeCursorPosition((e) => {
          setCursorPosition({
            line: e.position.lineNumber,
            column: e.position.column,
          });
        });
      }
    },
    [isSecondary, setCursorPosition, theme]
  );

  const monacoTheme =
    theme === 'light'
      ? 'vs'
      : theme === 'midnight'
        ? 'devforge-midnight'
        : 'devforge-dark';

  const displayPath = getRelativeDisplayPath(tab.path, workspaceRoot);
  const segments = displayPath.split(/[\\/]+/).filter(Boolean);

  return (
    <div className="flex-1 min-w-0 flex flex-col h-full bg-editor">
      {/* Breadcrumbs */}
      <div className="h-6 shrink-0 flex items-center gap-1 px-3 border-b border-border-subtle/70 bg-editor text-[11px] text-text-secondary overflow-x-auto">
        {segments.map((seg, idx) => (
          <React.Fragment key={`${tab.id}-bc-${idx}`}>
            {idx > 0 && (
              <ChevronRight className="w-3 h-3 text-text-muted shrink-0" />
            )}
            <span
              className={
                idx === segments.length - 1
                  ? 'text-text-primary font-medium'
                  : 'text-text-secondary'
              }
            >
              {seg}
            </span>
          </React.Fragment>
        ))}
      </div>

      {/* Monaco */}
      <div className="flex-1 min-h-0">
        <Editor
          height="100%"
          path={`${isSecondary ? 'split-' : ''}${tab.path}`}
          language={tab.language}
          value={fileContents[tab.fileId] ?? ''}
          theme={monacoTheme}
          onMount={handleMount}
          onChange={(val) => updateFileContent(tab.fileId, val ?? '')}
          options={{
            fontFamily: "'JetBrains Mono', Consolas, monospace",
            fontSize: editorFontSize,
            tabSize: editorTabSize,
            minimap: { enabled: editorMinimap },
            wordWrap: editorWordWrap,
            lineNumbers: 'on',
            smoothScrolling: true,
            cursorBlinking: 'smooth',
            padding: { top: 10, bottom: 10 },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            renderLineHighlight: 'line',
            bracketPairColorization: { enabled: true },
          }}
        />
      </div>
    </div>
  );
};

export const EditorWorkspace: React.FC = () => {
  const openTabs = useWorkbenchStore((s) => s.openTabs);
  const activeTabId = useWorkbenchStore((s) => s.activeTabId);
  const isSplitEditor = useWorkbenchStore((s) => s.isSplitEditor);
  const splitTabId = useWorkbenchStore((s) => s.splitTabId);
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);
  const autoSave = useWorkbenchStore((s) => s.autoSave);
  const autoSaveDelayMs = useWorkbenchStore((s) => s.autoSaveDelayMs);
  const fileContents = useWorkbenchStore((s) => s.fileContents);

  const setActiveTab = useWorkbenchStore((s) => s.setActiveTab);
  const requestCloseTab = useWorkbenchStore((s) => s.requestCloseTab);
  const saveFile = useWorkbenchStore((s) => s.saveFile);
  const toggleSplitEditor = useWorkbenchStore((s) => s.toggleSplitEditor);
  const editorMinimap = useWorkbenchStore((s) => s.editorMinimap);
  const editorWordWrap = useWorkbenchStore((s) => s.editorWordWrap);
  const updatePreference = useWorkbenchStore((s) => s.updatePreference);
  const showWelcomePage = useWorkbenchStore((s) => s.showWelcomePage);
  const formatActiveDocument = useWorkbenchStore(
    (s) => s.formatActiveDocument
  );
  const toggleFavoriteFile = useWorkbenchStore((s) => s.toggleFavoriteFile);
  const workspaceProfiles = useWorkbenchStore((s) => s.workspaceProfiles);
  const activeWorkspaceProfileId = useWorkbenchStore(
    (s) => s.activeWorkspaceProfileId
  );

  const activeProfile = workspaceProfiles.find(
    (w) => w.id === activeWorkspaceProfileId
  );
  const activeTab = openTabs.find((t) => t.id === activeTabId) ?? null;
  const isActiveFileFavorite = activeTab
    ? Boolean(activeProfile?.favoriteFiles.includes(activeTab.path))
    : false;
  const splitTab = openTabs.find((t) => t.id === splitTabId) ?? activeTab;

  // Auto-save with configurable delay when editing in a real workspace
  const activeContent = activeTab ? fileContents[activeTab.fileId] : undefined;
  useEffect(() => {
    if (!autoSave || !isRealWorkspace || !activeTab || !activeTab.isDirty) {
      return;
    }
    const timer = setTimeout(() => {
      void saveFile(activeTab.id);
    }, autoSaveDelayMs);
    return () => clearTimeout(timer);
  }, [
    autoSave,
    autoSaveDelayMs,
    isRealWorkspace,
    activeTab,
    activeContent,
    saveFile,
  ]);

  if (showWelcomePage || openTabs.length === 0 || !activeTab) {
    return <WelcomePage />;
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-editor">
      {/* Editor Tab Bar & Toolbar */}
      <div className="h-9 shrink-0 flex items-center justify-between border-b border-border-subtle bg-panel">
        <div className="flex items-center overflow-x-auto h-full">
          {openTabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`group h-full flex items-center gap-2 px-3 border-r border-border-subtle cursor-pointer text-xs transition-colors shrink-0 ${
                  isActive
                    ? 'bg-editor text-text-primary border-t-2 border-t-accent-primary'
                    : 'bg-panel text-text-secondary hover:bg-hover hover:text-text-primary'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 text-accent-primary shrink-0" />
                <span className="font-mono text-[12px]">{tab.name}</span>
                {tab.isDirty && (
                  <span
                    className="w-2 h-2 rounded-full bg-accent-primary"
                    title="Unsaved changes"
                  />
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    requestCloseTab(tab.id);
                  }}
                  className="p-0.5 rounded opacity-60 group-hover:opacity-100 hover:bg-hover text-text-secondary hover:text-text-primary"
                  title="Close Tab (Ctrl+W)"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Editor Toolbar */}
        <div className="flex items-center gap-1 px-2 shrink-0 border-l border-border-subtle h-full">
          <button
            type="button"
            onClick={() => void toggleFavoriteFile(activeTab.path)}
            title={
              isActiveFileFavorite
                ? 'Remove from Workspace Favorites'
                : 'Pin to Workspace Favorites'
            }
            className="p-1.5 rounded text-text-secondary hover:text-status-warning hover:bg-hover transition-colors"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                isActiveFileFavorite
                  ? 'text-status-warning fill-status-warning'
                  : ''
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => formatActiveDocument()}
            title="Format Document (Alt+Shift+F)"
            className="p-1.5 rounded text-text-secondary hover:text-accent-secondary hover:bg-hover transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void saveFile(activeTab.id)}
            title="Save File (Ctrl+S)"
            className={`p-1.5 rounded transition-colors ${
              activeTab.isDirty
                ? 'bg-accent-primary/20 text-accent-primary hover:bg-accent-primary/30'
                : 'text-text-secondary hover:text-text-primary hover:bg-hover'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              updatePreference(
                'editorWordWrap',
                editorWordWrap === 'on' ? 'off' : 'on'
              )
            }
            title="Toggle Word Wrap"
            className={`p-1.5 rounded transition-colors ${
              editorWordWrap === 'on'
                ? 'bg-active text-accent-primary'
                : 'text-text-secondary hover:text-text-primary hover:bg-hover'
            }`}
          >
            <WrapText className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updatePreference('editorMinimap', !editorMinimap)}
            title="Toggle Minimap"
            className={`p-1.5 rounded transition-colors ${
              editorMinimap
                ? 'bg-active text-accent-primary'
                : 'text-text-secondary hover:text-text-primary hover:bg-hover'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleSplitEditor}
            title="Toggle Split Editor"
            className={`p-1.5 rounded transition-colors ${
              isSplitEditor
                ? 'bg-active text-accent-primary'
                : 'text-text-secondary hover:text-text-primary hover:bg-hover'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editor Panes */}
      <div className="flex-1 min-h-0 flex">
        <SingleEditorPane tab={activeTab} />
        {isSplitEditor && splitTab && (
          <div className="flex-1 min-w-0 flex border-l border-border-subtle">
            <SingleEditorPane tab={splitTab} isSecondary />
          </div>
        )}
      </div>
    </div>
  );
};
