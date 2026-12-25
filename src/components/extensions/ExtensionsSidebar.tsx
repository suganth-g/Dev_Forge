import React from 'react';
import {
  ArrowUpCircle,
  Blocks,
  CheckCircle2,
  Download,
  ExternalLink,
  Search,
} from 'lucide-react';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';

export const ExtensionsSidebar: React.FC = () => {
  const extensionSearch = useWorkbenchStore((s) => s.extensionSearch);
  const setExtensionSearch = useWorkbenchStore((s) => s.setExtensionSearch);
  const extensionManifests = useWorkbenchStore((s) => s.extensionManifests);
  const fallbackExtensions = useWorkbenchStore((s) => s.extensions);
  const extensionUpdatesCount = useWorkbenchStore(
    (s) => s.extensionUpdatesCount
  );

  const installExtension = useWorkbenchStore((s) => s.installExtension);
  const setExtensionEnabled = useWorkbenchStore((s) => s.setExtensionEnabled);
  const changeExtensionVersion = useWorkbenchStore(
    (s) => s.changeExtensionVersion
  );
  const openExtensionDetails = useWorkbenchStore(
    (s) => s.openExtensionDetails
  );
  const setActiveModule = useWorkbenchStore((s) => s.setActiveModule);

  const items =
    extensionManifests.length > 0
      ? extensionManifests
      : fallbackExtensions.map((e) => ({
          ...e,
          enabled: e.installed,
          updateAvailable: false,
          latestVersion: e.version,
        }));

  const filtered = items.filter((ext) => {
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

  const renderCard = (ext: (typeof filtered)[number]) => (
    <div
      key={ext.id}
      onClick={() => openExtensionDetails(ext.id)}
      className="p-2.5 rounded border border-border-subtle bg-panel/70 hover:border-border-strong cursor-pointer transition-colors space-y-1.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded flex items-center justify-center shrink-0"
            style={{
              backgroundColor: `${ext.badgeColor}22`,
              color: ext.badgeColor,
            }}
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
        {ext.updateAvailable && (
          <ArrowUpCircle className="w-3.5 h-3.5 text-accent-primary shrink-0" />
        )}
      </div>

      <p className="text-[11px] text-text-secondary leading-snug line-clamp-2">
        {ext.description}
      </p>

      <div
        className="flex items-center justify-between pt-1"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-[10px] text-text-muted flex items-center gap-1">
          <Download className="w-3 h-3" />
          {ext.downloads}
        </span>

        {ext.installed ? (
          <div className="flex items-center gap-1">
            {ext.updateAvailable && (
              <button
                type="button"
                onClick={() =>
                  void changeExtensionVersion(ext.id, ext.latestVersion)
                }
                className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-accent-primary text-[#0D1117]"
              >
                Update
              </button>
            )}
            <button
              type="button"
              onClick={() => void setExtensionEnabled(ext.id, !ext.enabled)}
              className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                ext.enabled
                  ? 'border-status-success/30 text-status-success bg-status-success/10'
                  : 'border-border-subtle text-text-muted bg-app'
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              {ext.enabled ? 'Active' : 'Disabled'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void installExtension(ext.id)}
            className="px-2 py-0.5 rounded text-[11px] font-medium bg-accent-primary/15 text-accent-primary hover:bg-accent-primary/25 transition-colors"
          >
            Install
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
        <button
          type="button"
          onClick={() => setActiveModule('marketplace')}
          title="Open Full Marketplace Dashboard"
          className="inline-flex items-center gap-1 text-[10px] text-accent-primary hover:underline"
        >
          <span>Marketplace</span>
          <ExternalLink className="w-2.5 h-2.5" />
        </button>
      </div>

      {extensionUpdatesCount > 0 && (
        <button
          type="button"
          onClick={() => setActiveModule('marketplace')}
          className="mx-2.5 mt-2 px-2.5 py-1.5 rounded border border-accent-primary/30 bg-active text-left text-[11px] text-accent-primary flex items-center justify-between"
        >
          <span>{extensionUpdatesCount} update(s) ready</span>
          <ArrowUpCircle className="w-3.5 h-3.5" />
        </button>
      )}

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
              Marketplace ({marketplace.length})
            </p>
            <div className="space-y-2">{marketplace.map(renderCard)}</div>
          </div>
        )}
      </div>
    </div>
  );
};
