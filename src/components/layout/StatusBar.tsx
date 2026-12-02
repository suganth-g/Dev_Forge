import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Info,
  Sparkles,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { SAMPLE_PROBLEMS } from '@/services/sampleWorkspace';

export const StatusBar: React.FC = () => {
  const isRealWorkspace = useWorkbenchStore((s) => s.isRealWorkspace);
  const isGitRepo = useWorkbenchStore((s) => s.isGitRepo);
  const gitCurrentBranch = useWorkbenchStore((s) => s.gitCurrentBranch);
  const gitAhead = useWorkbenchStore((s) => s.gitAhead);
  const gitBehind = useWorkbenchStore((s) => s.gitBehind);
  const gitBranches = useWorkbenchStore((s) => s.gitBranches);
  const openTabs = useWorkbenchStore((s) => s.openTabs);
  const activeTabId = useWorkbenchStore((s) => s.activeTabId);
  const cursorPosition = useWorkbenchStore((s) => s.cursorPosition);
  const editorTabSize = useWorkbenchStore((s) => s.editorTabSize);
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);
  const setActiveBottomTab = useWorkbenchStore((s) => s.setActiveBottomTab);
  const toggleRightPanel = useWorkbenchStore((s) => s.toggleRightPanel);
  const rightPanelOpen = useWorkbenchStore((s) => s.rightPanelOpen);

  const currentBranch =
    isRealWorkspace && isGitRepo
      ? gitCurrentBranch || 'HEAD'
      : isRealWorkspace
        ? 'No Git'
        : gitBranches.find((b) => b.isCurrent)?.name ?? 'main';
  const activeTab = openTabs.find((t) => t.id === activeTabId);

  const warningCount = SAMPLE_PROBLEMS.filter((p) => p.severity === 'warning').length;
  const infoCount = SAMPLE_PROBLEMS.filter((p) => p.severity === 'info').length;

  return (
    <footer className="h-6 shrink-0 flex items-center justify-between border-t border-border-subtle bg-panel px-2.5 text-[11px] text-text-secondary">
      {/* Left items */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setActiveModule('git')}
          className="flex items-center gap-1.5 hover:text-text-primary transition-colors"
          title="Open Source Control (Ctrl+Shift+G)"
        >
          <GitBranch className="w-3.5 h-3.5 text-accent-primary" />
          <span className="font-mono">{currentBranch}</span>
          {(gitAhead > 0 || gitBehind > 0) && (
            <span className="font-mono text-[10px] text-accent-primary">
              {gitAhead > 0 ? `↑${gitAhead}` : ''}
              {gitBehind > 0 ? `↓${gitBehind}` : ''}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveBottomTab('problems')}
          className="flex items-center gap-2 hover:text-text-primary transition-colors"
          title="Open Problems Panel"
        >
          <span className="flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-status-warning" />
            <span>{warningCount}</span>
          </span>
          <span className="flex items-center gap-1">
            <Info className="w-3 h-3 text-accent-primary" />
            <span>{infoCount}</span>
          </span>
        </button>

        <span className="hidden md:flex items-center gap-1.5 text-text-muted">
          <CheckCircle2 className="w-3 h-3 text-status-success" />
          <span>Workbench Ready</span>
        </span>
      </div>

      {/* Right items */}
      <div className="flex items-center gap-3.5 shrink-0">
        {activeTab && (
          <>
            <span className="font-mono">
              Ln {cursorPosition.line}, Col {cursorPosition.column}
            </span>
            <span className="hidden sm:inline">Spaces: {editorTabSize}</span>
            <span className="hidden sm:inline">UTF-8</span>
            <span className="uppercase text-text-primary font-medium">
              {activeTab.language}
            </span>
          </>
        )}
        <button
          type="button"
          onClick={toggleRightPanel}
          className={`flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
            rightPanelOpen
              ? 'text-accent-secondary bg-active'
              : 'hover:text-text-primary'
          }`}
          title="Toggle AI Assistant"
        >
          <Sparkles className="w-3 h-3" />
          <span>AI Preview</span>
        </button>
      </div>
    </footer>
  );
};
