import React from 'react';
import { DiffEditor } from '@monaco-editor/react';
import { FileDiff, X } from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const GitDiffView: React.FC = () => {
  const activeDiff = useWorkbenchStore((s) => s.activeDiff);
  const closeFileDiff = useWorkbenchStore((s) => s.closeFileDiff);
  const theme = useWorkbenchStore((s) => s.theme);
  const editorFontSize = useWorkbenchStore((s) => s.editorFontSize);

  if (!activeDiff) return null;

  const monacoTheme =
    theme === 'light'
      ? 'vs'
      : theme === 'midnight'
        ? 'devforge-midnight'
        : 'devforge-dark';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-editor">
      <div className="h-9 shrink-0 flex items-center justify-between px-3 border-b border-border-subtle bg-panel">
        <div className="flex items-center gap-2 min-w-0">
          <FileDiff className="w-4 h-4 text-accent-primary shrink-0" />
          <span className="text-xs font-mono text-text-primary truncate">
            {activeDiff.filePath}
          </span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
              activeDiff.staged
                ? 'bg-status-success/15 text-status-success'
                : 'bg-status-warning/15 text-status-warning'
            }`}
          >
            {activeDiff.staged ? 'Staged Diff' : 'Working Tree Diff'}
          </span>
        </div>

        <button
          type="button"
          onClick={closeFileDiff}
          title="Close Diff Viewer"
          className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 min-h-0">
        <DiffEditor
          height="100%"
          language={activeDiff.language}
          original={activeDiff.original}
          modified={activeDiff.modified}
          theme={monacoTheme}
          options={{
            readOnly: true,
            renderSideBySide: true,
            fontFamily: "'JetBrains Mono', Consolas, monospace",
            fontSize: editorFontSize,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
          }}
        />
      </div>
    </div>
  );
};
