import React, { useState } from 'react';
import {
  Bot,
  Code2,
  FileSearch,
  Send,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

const SUGGESTED_ACTIONS = [
  {
    id: 'explain',
    label: 'Explain active file architecture',
    icon: FileSearch,
  },
  {
    id: 'tests',
    label: 'Generate unit test cases',
    icon: Code2,
  },
  {
    id: 'refactor',
    label: 'Review middleware for edge cases',
    icon: Wrench,
  },
];

export const AiAssistantPanel: React.FC = () => {
  const rightPanelOpen = useWorkbenchStore((s) => s.rightPanelOpen);
  const toggleRightPanel = useWorkbenchStore((s) => s.toggleRightPanel);
  const pushToast = useWorkbenchStore((s) => s.pushToast);

  const [prompt, setPrompt] = useState('');

  if (!rightPanelOpen) return null;

  const handleComingSoon = (actionLabel?: string) => {
    pushToast(
      'AI Assistant — Coming Soon',
      actionLabel
        ? `"${actionLabel}" will be connected in a future phase.`
        : 'AI model integration is scheduled for a future phase.',
      'info'
    );
  };

  return (
    <aside
      aria-label="AI Assistant"
      className="w-72 shrink-0 flex flex-col border-l border-border-subtle bg-sidebar"
    >
      {/* Header */}
      <div className="h-9 shrink-0 flex items-center justify-between px-3 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent-secondary" />
          <span className="text-xs font-semibold text-text-primary">
            DevX tool AI
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-secondary/15 text-accent-secondary font-medium">
            Coming Soon
          </span>
        </div>
        <button
          type="button"
          onClick={toggleRightPanel}
          className="p-1 rounded text-text-secondary hover:text-text-primary hover:bg-hover"
          title="Hide Assistant"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
        <div className="rounded-md border border-border-subtle bg-panel p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-6 h-6 rounded flex items-center justify-center bg-accent-secondary/15 text-accent-secondary">
              <Bot className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-semibold text-text-primary">
              Assistant Preview
            </span>
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            Context-aware code generation, inline diffs, and API test synthesis
            are planned for a future release. In Phase 1, this panel previews
            the assistant workspace.
          </p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-2">
            Suggested Actions
          </p>
          <div className="flex flex-col gap-1.5">
            {SUGGESTED_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => handleComingSoon(action.label)}
                  className="flex items-center gap-2 text-left px-2.5 py-2 rounded border border-border-subtle bg-app/60 hover:bg-hover hover:border-border-strong text-xs text-text-secondary hover:text-text-primary transition-colors"
                >
                  <Icon className="w-3.5 h-3.5 text-accent-secondary shrink-0" />
                  <span className="truncate">{action.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Prompt Input */}
      <div className="p-3 border-t border-border-subtle bg-panel/60">
        <div className="rounded-md border border-border-subtle bg-app p-2 focus-within:border-accent-secondary transition-colors">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask DevX tool AI... (Coming soon)"
            className="w-full resize-none bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-border-subtle/60">
            <span className="text-[10px] text-text-muted">
              Phase 1 UI Placeholder
            </span>
            <button
              type="button"
              onClick={() => {
                handleComingSoon(prompt.trim() || undefined);
                setPrompt('');
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-accent-secondary/20 text-accent-secondary hover:bg-accent-secondary/30 transition-colors"
            >
              <span>Send</span>
              <Send className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
