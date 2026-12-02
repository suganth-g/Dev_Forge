import React from 'react';
import { Blocks, CheckCircle2, Download, Search } from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const ExtensionsSidebar: React.FC = () => {
  const extensionSearch = useWorkbenchStore((s) => s.extensionSearch);
  const setExtensionSearch = useWorkbenchStore((s) => s.setExtensionSearch);
  const extensions = useWorkbenchStore((s) => s.extensions);
  const pushToast = useWorkbenchStore((s) => s.pushToast);

  const filtered = extensions.filter((ext) => {
    const q = extensionSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      ext.name.toLowerCase().includes(q) ||
      ext.description.toLowerCase().includes(q) ||
      ext.category.toLowerCase().includes(q)
    );
  });

  const installed = filtered.filter((e) => e.installed);
  const marketplace = filtered.filter((e) => !e.installed);

  const renderCard = (ext: (typeof extensions)[number]) => (
    <div
      key={ext.id}
      className="p-2.5 rounded border border-border-subtle bg-panel/70 hover:border-border-strong transition-colors space-y-1.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${ext.badgeColor}22`, color: ext.badgeColor }}
          >
            <Blocks className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-text-primary truncate">
              {ext.name}
            </p>
            <p className="text-[10px] text-text-muted truncate">
              {ext.publisher} · v{ext.version}
            </p>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-text-secondary leading-snug line-clamp-2">
        {ext.description}
      </p>

      <div className="flex items-center justify-between pt-1">
        <span className="text-[10px] text-text-muted flex items-center gap-1">
          <Download className="w-3 h-3" />
          {ext.downloads}
        </span>

        {ext.installed ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-status-success">
            <CheckCircle2 className="w-3 h-3" />
            Installed
          </span>
        ) : (
          <button
            type="button"
            onClick={() =>
              pushToast(
                'Extension Marketplace — Coming Soon',
                `Installing "${ext.name}" will be enabled in a future phase.`,
                'info'
              )
            }
            className="px-2 py-0.5 rounded text-[11px] font-medium bg-accent-primary/15 text-accent-primary hover:bg-accent-primary/25 transition-colors"
          >
            Install (Soon)
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full">
      <div className="h-9 shrink-0 flex items-center justify-between px-3 border-b border-border-subtle">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          Extensions
        </span>
        <span className="text-[10px] text-text-muted">Preview</span>
      </div>

      <div className="p-2.5 border-b border-border-subtle">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-border-subtle bg-app focus-within:border-accent-primary">
          <Search className="w-3.5 h-3.5 text-text-muted shrink-0" />
          <input
            type="text"
            value={extensionSearch}
            onChange={(e) => setExtensionSearch(e.target.value)}
            placeholder="Search extensions..."
            className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
        {installed.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Installed ({installed.length})
            </p>
            <div className="space-y-2">{installed.map(renderCard)}</div>
          </div>
        )}

        {marketplace.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Recommended ({marketplace.length})
            </p>
            <div className="space-y-2">{marketplace.map(renderCard)}</div>
          </div>
        )}
      </div>
    </div>
  );
};
