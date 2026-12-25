import React, { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  Layers,
  PlayCircle,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const WorkflowTemplatesPanel: React.FC = () => {
  const workflowTemplates = useWorkbenchStore((s) => s.workflowTemplates);
  const createWorkflowFromTemplate = useWorkbenchStore(
    (s) => s.createWorkflowFromTemplate
  );
  const deleteCustomTemplate = useWorkbenchStore(
    (s) => s.deleteCustomTemplate
  );

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [customNames, setCustomNames] = useState<Record<string, string>>({});

  const categories = useMemo(() => {
    const set = new Set<string>(['All', 'Custom']);
    for (const t of workflowTemplates) {
      set.add(t.category);
    }
    return Array.from(set);
  }, [workflowTemplates]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return workflowTemplates.filter((tpl) => {
      if (category === 'Custom' && !tpl.isCustom) return false;
      if (category !== 'All' && category !== 'Custom' && tpl.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [workflowTemplates, query, category]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div className="p-4 border-b border-border-subtle bg-panel/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent-primary" />
              <span>Reusable Automation Templates</span>
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              Start from built-in engineering pipelines or custom templates you
              saved from the Visual Builder.
            </p>
          </div>
          <span className="text-[11px] font-mono text-text-muted">
            {workflowTemplates.length} templates available
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-2.5 h-8 rounded border border-border-subtle bg-app focus-within:border-accent-primary min-w-[220px] flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border shrink-0 transition-colors ${
                  category === cat
                    ? 'border-accent-primary bg-active text-accent-primary'
                    : 'border-border-subtle bg-panel text-text-secondary hover:text-text-primary'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 content-start">
        {filtered.map((tpl) => (
          <div
            key={tpl.id}
            className="p-4 rounded-lg border border-border-subtle bg-panel flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Layers className="w-4 h-4 text-accent-primary shrink-0" />
                  <h3 className="text-xs font-semibold text-text-primary truncate">
                    {tpl.name}
                  </h3>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${
                    tpl.isCustom
                      ? 'bg-accent-secondary/20 text-accent-secondary'
                      : 'bg-app border border-border-subtle text-text-muted'
                  }`}
                >
                  {tpl.isCustom ? 'Custom' : tpl.category}
                </span>
              </div>

              <p className="text-[11px] text-text-secondary leading-relaxed">
                {tpl.description}
              </p>

              <div className="flex flex-wrap gap-1 pt-0.5">
                {tpl.nodes.map((n) => (
                  <span
                    key={n.id}
                    className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-app border border-border-subtle text-text-secondary"
                  >
                    {n.type}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-border-subtle/70 space-y-2">
              <input
                type="text"
                value={customNames[tpl.id] ?? ''}
                onChange={(e) =>
                  setCustomNames((prev) => ({
                    ...prev,
                    [tpl.id]: e.target.value,
                  }))
                }
                placeholder={`Name (default: ${tpl.name})`}
                className="w-full h-7 px-2 rounded border border-border-subtle bg-app text-[11px] text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary"
              />

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void createWorkflowFromTemplate(
                      tpl.id,
                      customNames[tpl.id]?.trim() || undefined
                    )
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded text-xs font-semibold bg-accent-primary text-[#0D1117] hover:opacity-90"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  <span>Use Template</span>
                </button>

                {tpl.isCustom && (
                  <button
                    type="button"
                    onClick={() => void deleteCustomTemplate(tpl.id)}
                    title="Delete custom template"
                    className="p-2 rounded border border-border-subtle bg-app hover:bg-hover text-text-muted hover:text-status-error"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full p-10 text-center text-xs text-text-muted flex flex-col items-center gap-2">
            <BookmarkCheck className="w-6 h-6 opacity-40" />
            <span>No workflow templates match your search.</span>
          </div>
        )}
      </div>
    </div>
  );
};
